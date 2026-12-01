use toolhub_skills::bundle::SkillBundle;

const SAMPLE: &[u8] = include_bytes!("../../../skills/market/media-inspect.toolhub-skill.json");

#[test]
fn migration_rejects_paths_and_credentials_in_description_and_instructions() {
    for value in [
        "C:/Users/demo/private.txt",
        r"\\server\share\private.txt",
        "/home/demo/private.txt",
        "/mnt/local/private.txt",
        "/私有目录/配置.json",
        "配置路径：/Users/张三/private.json",
        "path:/Users/demo/private.json",
        "~/.ssh",
        "/secret",
        "Password=abc",
        "postgresql://someone:abc@example.org/test",
        "https://example.org?token=abc",
        "-----BEGIN RSA PRIVATE KEY-----",
        "OPENAI_API_KEY=fixture-secret-for-a-test",
        "Authorization: Bearer fixture-secret-for-a-test",
        "-----BEGIN PRIVATE KEY-----",
        "ghp_samplevalueintendedonlyforatest123",
    ] {
        let mut bundle = SkillBundle::parse(SAMPLE).unwrap();
        bundle.instructions.push_str(&format!("\n{value}"));
        assert!(
            bundle.migration_bytes().is_err(),
            "migration accepted {value}"
        );
        let mut bundle = SkillBundle::parse(SAMPLE).unwrap();
        bundle.manifest.description = value.into();
        assert!(
            bundle.migration_bytes().is_err(),
            "migration accepted {value} in metadata"
        );
    }
}

#[test]
fn migration_accepts_canonical_portable_instructions_with_placeholders() {
    let mut bundle = SkillBundle::parse(SAMPLE).unwrap();
    bundle.instructions.push_str("\nUse ${TOOLHUB_API_KEY} and <input-file> when requested.\nReference https://example.org/docs.");
    let bytes = bundle.migration_bytes().unwrap();
    assert_eq!(
        SkillBundle::parse(&bytes).unwrap().instructions,
        bundle.instructions
    );
}
