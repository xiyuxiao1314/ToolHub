//! Native selection is completed before the frontend receives an editable program draft.
#[tauri::command]
pub async fn pick_program_path(
    window: tauri::WebviewWindow,
    directory: bool,
) -> Result<Option<String>, String> {
    #[cfg(windows)]
    {
        let owner = window.hwnd().map_err(|e| e.to_string())?.0 as usize;
        tauri::async_runtime::spawn_blocking(move || {
            pick(owner, directory, false, false, false, false)
        })
        .await
        .map_err(|e| e.to_string())?
    }
    #[cfg(not(windows))]
    {
        let _ = window;
        #[cfg(target_os = "macos")]
        return tauri::async_runtime::spawn_blocking(move || {
            crate::macos::choose(
                if directory { "folder" } else { "file" },
                if directory {
                    "选择命令工作目录"
                } else {
                    "选择启动文件"
                },
            )
        })
        .await
        .map_err(|e| e.to_string())?;
        #[cfg(not(target_os = "macos"))]
        {
            let _ = directory;
            Err("当前平台暂不支持程序选择器".into())
        }
    }
}

#[cfg(windows)]
fn pick(
    owner: usize,
    directory: bool,
    skill: bool,
    bundle: bool,
    artifact: bool,
    media: bool,
) -> Result<Option<String>, String> {
    use windows::{
        core::w,
        Win32::{
            Foundation::HWND,
            System::Com::*,
            UI::Shell::{Common::COMDLG_FILTERSPEC, *},
        },
    };
    struct Apartment;
    impl Drop for Apartment {
        fn drop(&mut self) {
            unsafe { CoUninitialize() }
        }
    }
    // This dedicated worker owns the COM apartment for the lifetime of the dialog.
    unsafe {
        CoInitializeEx(None, COINIT_APARTMENTTHREADED)
            .ok()
            .map_err(|e| e.to_string())?;
        let _apartment = Apartment;
        let dialog: IFileOpenDialog = CoCreateInstance(&FileOpenDialog, None, CLSCTX_INPROC_SERVER)
            .map_err(|e| e.to_string())?;
        let options = FOS_FORCEFILESYSTEM
            | FOS_PATHMUSTEXIST
            | FOS_NOCHANGEDIR
            | if directory {
                FOS_PICKFOLDERS
            } else {
                FOS_FILEMUSTEXIST | FOS_NODEREFERENCELINKS
            };
        dialog.SetOptions(options).map_err(|e| e.to_string())?;
        dialog
            .SetTitle(if media {
                w!("选择输入媒体文件")
            } else if artifact {
                if directory {
                    w!("选择产物管理目录")
                } else {
                    w!("选择产物文件")
                }
            } else if bundle {
                w!("选择 ToolHub 通用能力包 JSON 文件")
            } else if skill {
                w!("选择 Skill 目录（含 SKILL.md）")
            } else if directory {
                w!("选择命令工作目录")
            } else {
                w!("选择程序启动文件")
            })
            .map_err(|e| e.to_string())?;
        if !directory {
            dialog
                .SetFileTypes(&[COMDLG_FILTERSPEC {
                    pszName: if media { w!("媒体文件") } else if artifact {
                        w!("所有产物文件")
                    } else if bundle {
                        w!("ToolHub 能力包")
                    } else {
                        w!("程序与启动文件")
                    },
                    pszSpec: if media { w!("*.mp4;*.mkv;*.mov;*.avi;*.webm;*.m4v;*.mpeg;*.mpg;*.wmv;*.flv;*.ts;*.wav;*.mp3;*.m4a;*.flac;*.ogg;*.aac") } else if artifact {
                        w!("*.*")
                    } else if bundle {
                        w!("*.toolhub-skill.json;*.json")
                    } else {
                        w!("*.exe;*.bat;*.cmd;*.lnk;*.ps1")
                    },
                }])
                .map_err(|e| e.to_string())?;
        }
        if let Err(e) = dialog.Show(Some(HWND(owner as *mut _))) {
            if e.code().0 == 0x800704c7u32 as i32 {
                return Ok(None);
            }
            return Err(e.to_string());
        }
        let path = dialog
            .GetResult()
            .and_then(|item| item.GetDisplayName(SIGDN_FILESYSPATH))
            .map_err(|e| e.to_string())?;
        let result = path.to_string().map_err(|e| e.to_string());
        CoTaskMemFree(Some(path.0.cast()));
        result.map(Some)
    }
}

#[tauri::command]
pub async fn pick_skill_folder(window: tauri::WebviewWindow) -> Result<Option<String>, String> {
    #[cfg(windows)]
    {
        let owner = window.hwnd().map_err(|e| e.to_string())?.0 as usize;
        tauri::async_runtime::spawn_blocking(move || pick(owner, true, true, false, false, false))
            .await
            .map_err(|e| e.to_string())?
    }
    #[cfg(not(windows))]
    {
        let _ = window;
        #[cfg(target_os = "macos")]
        return tauri::async_runtime::spawn_blocking(|| {
            crate::macos::choose("folder", "选择 Skill 目录（含 SKILL.md）")
        })
        .await
        .map_err(|e| e.to_string())?;
        #[cfg(not(target_os = "macos"))]
        Err("当前平台暂不支持 Skill 目录选择器".into())
    }
}
#[tauri::command]
pub fn builtin_skill_paths() -> Result<Vec<String>, String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let packaged = crate::installation::asset_root(&exe)?.join("skills/library");
    let root = if packaged.is_dir() {
        packaged
    } else {
        std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../skills/library")
    };
    Ok(["media-compress", "pdf-text-ocr"]
        .iter()
        .map(|name| root.join(name).join("skill.json"))
        .filter(|p| p.is_file())
        .map(|p| p.to_string_lossy().into_owned())
        .collect())
}

pub async fn pick_bundle_file(window: tauri::WebviewWindow) -> Result<Option<String>, String> {
    #[cfg(windows)]
    {
        let owner = window.hwnd().map_err(|e| e.to_string())?.0 as usize;
        tauri::async_runtime::spawn_blocking(move || pick(owner, false, false, true, false, false))
            .await
            .map_err(|e| e.to_string())?
    }
    #[cfg(not(windows))]
    {
        let _ = window;
        #[cfg(target_os = "macos")]
        return tauri::async_runtime::spawn_blocking(|| {
            crate::macos::choose("file", "选择 ToolHub 通用能力包 JSON 文件")
        })
        .await
        .map_err(|e| e.to_string())?;
        #[cfg(not(target_os = "macos"))]
        Err("当前平台暂不支持能力包选择器".into())
    }
}
pub async fn save_bundle_file(
    window: tauri::WebviewWindow,
    name: String,
) -> Result<Option<String>, String> {
    save_file(window, name, SaveKind::Bundle).await
}
pub async fn save_text_document(window: tauri::WebviewWindow, name: String) -> Result<Option<String>, String> {
    save_file(window, name, SaveKind::Document).await
}
pub async fn save_migration_file(window: tauri::WebviewWindow) -> Result<Option<String>, String> {
    save_file(window, "toolhub-workbench.json".into(), SaveKind::Migration).await
}

#[derive(Clone, Copy)]
enum SaveKind {
    Bundle,
    Document,
    Media,
    Migration,
}

async fn save_file(
    window: tauri::WebviewWindow,
    name: String,
    kind: SaveKind,
) -> Result<Option<String>, String> {
    #[cfg(windows)]
    {
        let owner = window.hwnd().map_err(|e| e.to_string())?.0 as usize;
        tauri::async_runtime::spawn_blocking(move || {
            use windows::{
                core::{w, HSTRING},
                Win32::{
                    Foundation::HWND,
                    System::Com::*,
                    UI::Shell::{Common::COMDLG_FILTERSPEC, *},
                },
            };
            struct Apartment;
            impl Drop for Apartment {
                fn drop(&mut self) {
                    unsafe { CoUninitialize() }
                }
            }
            unsafe {
                CoInitializeEx(None, COINIT_APARTMENTTHREADED)
                    .ok()
                    .map_err(|e| e.to_string())?;
                let _apartment = Apartment;
                let dialog: IFileSaveDialog =
                    CoCreateInstance(&FileSaveDialog, None, CLSCTX_INPROC_SERVER)
                        .map_err(|e| e.to_string())?;
                dialog
                    .SetOptions(
                        FOS_FORCEFILESYSTEM
                            | FOS_PATHMUSTEXIST
                            | FOS_NOCHANGEDIR
                            | FOS_OVERWRITEPROMPT,
                    )
                    .map_err(|e| e.to_string())?;
                dialog
                    .SetTitle(match kind {
                        SaveKind::Bundle => w!("导出 ToolHub 通用能力包"),
                        SaveKind::Document => w!("导出扩展文档"),
                        SaveKind::Media => w!("保存媒体处理结果"),
                        SaveKind::Migration => w!("导出 ToolHub 工作台迁移包"),
                    })
                    .map_err(|e| e.to_string())?;
                dialog
                    .SetFileName(&HSTRING::from(&name))
                    .map_err(|e| e.to_string())?;
                dialog
                    .SetDefaultExtension(&HSTRING::from(name.rsplit('.').next().unwrap_or("json")))
                    .map_err(|e| e.to_string())?;
                dialog
                    .SetFileTypes(&[COMDLG_FILTERSPEC {
                        pszName: match kind {
                            SaveKind::Bundle => w!("ToolHub 能力包"),
                            SaveKind::Document => w!("文本预设"),
                            SaveKind::Media => w!("媒体文件"),
                            SaveKind::Migration => w!("ToolHub 工作台迁移包"),
                        },
                        pszSpec: match kind {
                            SaveKind::Bundle => w!("*.toolhub-skill.json"),
                            SaveKind::Document => w!("*.md;*.json;*.txt"),
                            SaveKind::Media => w!("*.*"),
                            SaveKind::Migration => w!("*.json"),
                        },
                    }])
                    .map_err(|e| e.to_string())?;
                if let Err(e) = dialog.Show(Some(HWND(owner as *mut _))) {
                    if e.code().0 == 0x800704c7u32 as i32 {
                        return Ok(None);
                    }
                    return Err(e.to_string());
                }
                let path = dialog
                    .GetResult()
                    .and_then(|item| item.GetDisplayName(SIGDN_FILESYSPATH))
                    .map_err(|e| e.to_string())?;
                let result = path.to_string().map_err(|e| e.to_string());
                CoTaskMemFree(Some(path.0.cast()));
                result.map(Some)
            }
        })
        .await
        .map_err(|e| e.to_string())?
    }
    #[cfg(not(windows))]
    {
        let _ = window;
        #[cfg(target_os = "macos")]
        return tauri::async_runtime::spawn_blocking(move || {
            let operation = if matches!(kind, SaveKind::Migration) { "save_migration" } else { "save" };
            crate::macos::choose(operation, &name)
        })
        .await
        .map_err(|e| e.to_string())?;
        #[cfg(not(target_os = "macos"))]
        {
            let _ = (name, kind);
            Err("当前平台暂不支持能力包导出选择器".into())
        }
    }
}

/// Pick a specific task folder or regular artifact file using the native dialog.
#[tauri::command]
pub async fn pick_artifact_path(
    window: tauri::WebviewWindow,
    directory: bool,
) -> Result<Option<String>, String> {
    #[cfg(windows)]
    {
        let owner = window.hwnd().map_err(|e| e.to_string())?.0 as usize;
        tauri::async_runtime::spawn_blocking(move || {
            pick(owner, directory, false, false, true, false)
        })
        .await
        .map_err(|e| e.to_string())?
    }
    #[cfg(target_os = "macos")]
    {
        let _ = window;
        tauri::async_runtime::spawn_blocking(move || {
            crate::macos::choose(
                if directory { "folder" } else { "file" },
                if directory {
                    "选择产物管理目录"
                } else {
                    "选择产物文件"
                },
            )
        })
        .await
        .map_err(|e| e.to_string())?
    }
    #[cfg(not(any(windows, target_os = "macos")))]
    {
        let _ = (window, directory);
        Err("当前平台暂不支持产物选择器".into())
    }
}

#[tauri::command]
pub async fn pick_cli_path(
    window: tauri::WebviewWindow,
    save: bool,
    name: String,
) -> Result<Option<String>, String> {
    if name.is_empty() || name.len() > 240 || name.contains(['/', '\\', '\0', ':']) {
        return Err("invalid media filename".into());
    }
    if save {
        return save_file(window, name, SaveKind::Media).await;
    }
    #[cfg(windows)]
    {
        let owner = window.hwnd().map_err(|e| e.to_string())?.0 as usize;
        tauri::async_runtime::spawn_blocking(move || pick(owner, false, false, false, false, true))
            .await
            .map_err(|e| e.to_string())?
    }
    #[cfg(target_os = "macos")]
    {
        let _ = window;
        tauri::async_runtime::spawn_blocking(|| crate::macos::choose("file", "选择输入媒体文件"))
            .await
            .map_err(|e| e.to_string())?
    }
    #[cfg(not(any(windows, target_os = "macos")))]
    {
        let _ = window;
        Err("media picker unavailable".into())
    }
}
