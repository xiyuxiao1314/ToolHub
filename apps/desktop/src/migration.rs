//! Versioned workbench export and saving through the native dialog.
use serde_json::Value;
use std::{io::Write, path::PathBuf};
use toolhub_skills::bundle::contains_private_migration_content;

const SCHEMA: &str = "toolhub.workbench-migration/v1";
const MAX_BYTES: usize = 8 * 1024 * 1024;

fn fields(value: &Value, allowed: &[&str]) -> bool {
    value
        .as_object()
        .is_some_and(|object| object.keys().all(|key| allowed.contains(&key.as_str())))
}

fn identifier(value: &Value) -> bool {
    value.as_str().is_some_and(|id| {
        id.len() <= 128
            && id.as_bytes().first().is_some_and(u8::is_ascii_alphanumeric)
            && id
                .bytes()
                .all(|byte| byte.is_ascii_alphanumeric() || b"._+-".contains(&byte))
    })
}

fn one_of(value: &Value, choices: &[&str]) -> bool {
    value.is_null() || value.as_str().is_some_and(|text| choices.contains(&text))
}

fn valid_digest(value: &Value, prefix: &str) -> bool {
    value
        .as_str()
        .and_then(|text| text.strip_prefix(prefix))
        .is_some_and(|digest| {
            digest.len() == 64
                && digest
                    .bytes()
                    .all(|byte| byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte))
        })
}

fn display_preferences(preferences: &Value) -> bool {
    fields(preferences, &["appearance", "navigation", "tools"])
        && preferences.get("appearance").is_none_or(|value| {
            fields(value, &["theme_id", "layout", "density"])
                && value
                    .get("theme_id")
                    .is_none_or(|id| id.is_null() || identifier(id))
                && value
                    .get("layout")
                    .is_none_or(|layout| one_of(layout, &["left", "right", "top"]))
                && value
                    .get("density")
                    .is_none_or(|density| one_of(density, &["comfortable", "compact"]))
        })
        && preferences.get("tools").is_none_or(|value| {
            fields(value, &["show_hidden", "grouped", "page_size"])
                && ["show_hidden", "grouped"]
                    .iter()
                    .all(|name| value.get(name).is_none_or(Value::is_boolean))
                && value
                    .get("page_size")
                    .is_none_or(|size| matches!(size.as_u64(), Some(6 | 12 | 24)))
        })
        && preferences.get("navigation").is_none_or(|value| {
            fields(value, &["pins", "collapsed"])
                && value.get("collapsed").is_none_or(Value::is_boolean)
                && value.get("pins").is_none_or(|pins| {
                    pins.as_array()
                        .is_some_and(|items| items.len() <= 8 && items.iter().all(identifier))
                })
        })
}

fn validate_export(document: &Value) -> Result<(), String> {
    let invalid = || "迁移包包含不支持的字段或格式".to_owned();
    if document["schema"] != SCHEMA
        || !fields(document, &["schema", "preferences", "skills", "extensions"])
        || !display_preferences(&document["preferences"])
    {
        return Err(invalid());
    }
    let extensions = document["extensions"].as_array().ok_or_else(invalid)?;
    let skills = document["skills"].as_array().ok_or_else(invalid)?;
    if extensions.len() > 32 || skills.len() > 256 {
        return Err(invalid());
    }
    for extension in extensions {
        if !fields(extension, &["id", "version", "digest", "enabled"])
            || !identifier(&extension["id"])
            || !extension["version"].is_string()
            || !extension["enabled"].is_boolean()
            || !valid_digest(&extension["digest"], "")
        {
            return Err(invalid());
        }
    }
    for skill in skills {
        if !fields(
            skill,
            &[
                "id",
                "version",
                "digest",
                "content_digest",
                "requires",
                "optional",
                "bundle",
            ],
        ) || !identifier(&skill["id"])
            || skill
                .get("version")
                .is_some_and(|version| !version.is_string())
            || skill
                .get("digest")
                .is_some_and(|value| !valid_digest(value, ""))
            || skill
                .get("content_digest")
                .is_some_and(|value| !valid_digest(value, "v2:"))
        {
            return Err(invalid());
        }
        for name in ["requires", "optional"] {
            if skill.get(name).is_some_and(|rows| {
                !rows.as_array().is_some_and(|items| {
                    items.len() <= 32
                        && items.iter().all(|value| {
                            fields(value, &["capability", "version", "optional"])
                                && identifier(&value["capability"])
                                && value.get("version").is_none_or(Value::is_string)
                                && value.get("optional").is_none_or(Value::is_boolean)
                        })
                })
            }) {
                return Err(invalid());
            }
        }
        if let Some(value) = skill.get("bundle") {
            let digest = skill["digest"].as_str().ok_or_else(invalid)?;
            let bundle = crate::market::validate_migration_bundle(value, digest)?;
            if skill["id"].as_str() != Some(bundle.manifest.id.as_str())
                || skill["version"].as_str() != Some(bundle.version.as_str())
            {
                return Err(invalid());
            }
        }
    }
    if contains_private_migration_content(document) {
        return Err("迁移包含本机路径或疑似凭证".into());
    }
    Ok(())
}

fn canonical_export(contents: &str) -> Result<String, String> {
    if contents.len() > MAX_BYTES {
        return Err("迁移文件超过 8 MB".into());
    }
    let document = serde_json::from_str(contents).map_err(|_| "迁移文件格式有误")?;
    validate_export(&document)?;
    let canonical = serde_json::to_string_pretty(&document).map_err(|_| "迁移文件格式有误")?;
    if canonical.len() > MAX_BYTES {
        return Err("迁移文件超过 8 MB".into());
    }
    Ok(canonical)
}

#[tauri::command]
pub async fn save_workbench_migration(
    window: tauri::WebviewWindow,
    contents: String,
) -> Result<Option<String>, String> {
    let contents = canonical_export(&contents)?;
    let Some(path) = crate::program_picker::save_migration_file(window).await? else {
        return Ok(None);
    };
    let path = PathBuf::from(path);
    if !path
        .extension()
        .and_then(|ext| ext.to_str())
        .is_some_and(|ext| ext.eq_ignore_ascii_case("json"))
    {
        return Err("请选择 .json 文件名".into());
    }
    if path.exists() && crate::market::linked(&path)? {
        return Err("不能覆盖链接文件".into());
    }
    let staged = path.with_file_name(format!(".toolhub-migration-{}.tmp", uuid::Uuid::new_v4()));
    let mut file = std::fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&staged)
        .map_err(|error| format!("无法保存迁移包：{error}"))?;
    let written = file
        .write_all(contents.as_bytes())
        .and_then(|_| file.sync_all());
    drop(file);
    if let Err(error) = written.and_then(|_| std::fs::rename(&staged, &path)) {
        let _ = std::fs::remove_file(staged);
        return Err(format!("无法保存迁移包：{error}"));
    }
    Ok(Some(path.to_string_lossy().into_owned()))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use sha2::{Digest, Sha256};
    use toolhub_skills::bundle::SkillBundle;

    #[test]
    fn native_export_rejects_nonportable_fields_and_paths() {
        let clean = json!({
            "schema": SCHEMA, "preferences": {"tools":{"page_size":12}},
            "skills":[{"id":"test.workflow","content_digest":format!("v2:{}", "b".repeat(64))}],
            "extensions":[{"id":"example.addon","version":"v1.0","digest":"a".repeat(64),"enabled":true}]
        });
        assert!(validate_export(&clean).is_ok());
        for (key, data) in [
            ("/preferences/tools", json!({"auto_approve_execution":true})),
            (
                "/preferences",
                json!({"appearance":{"theme_id":"C:/private/theme"}}),
            ),
            ("/preferences", json!({"appearance":{"layout":123}})),
            ("/extensions/0", json!({"id":"example","script":"execute"})),
        ] {
            let mut document = clean.clone();
            *document.pointer_mut(key).unwrap() = data;
            assert!(validate_export(&document).is_err());
        }
    }

    #[test]
    fn saved_document_uses_only_values_seen_by_validation() {
        let source = r#"{"schema":"toolhub.workbench-migration/v1","preferences":{"appearance":{"theme_id":"C:/private","theme_id":"example.theme"}},"skills":[],"extensions":[]}"#;
        let saved = canonical_export(source).unwrap();
        assert!(!saved.contains("C:/private"));
        assert!(saved.contains("example.theme"));
    }

    #[test]
    fn native_export_checks_opted_in_canonical_bundle_and_digest() {
        let bytes = include_bytes!("../../../skills/market/media-inspect.toolhub-skill.json");
        let bundle = SkillBundle::parse(bytes).unwrap();
        let digest = hex::encode(Sha256::digest(bundle.migration_bytes().unwrap()));
        let mut document = json!({
            "schema": SCHEMA, "preferences":{}, "extensions":[],
            "skills":[{"id":bundle.manifest.id,"version":bundle.version,"digest":digest,"bundle":bundle}]
        });
        assert!(validate_export(&document).is_ok());
        document["skills"][0]["bundle"]["manifest"]["api_key"] = json!("fixture");
        assert!(validate_export(&document).is_err());
    }
}
