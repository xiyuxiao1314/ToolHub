<div align="center">
  <img src="apps/desktop/icons/icon.png" width="96" alt="ToolHub logo" />
  <h1>ToolHub</h1>
  <p><strong>让 Agent 先找到本机已有的工具，再开始工作。</strong></p>
  <p>A local tool hub for people and AI agents. Discover, resolve and reuse what's already on your machine.</p>
  <p>
    <a href="https://github.com/xiyuxiao1314/ToolHub/releases"><img alt="Release" src="https://img.shields.io/github/v/release/xiyuxiao1314/ToolHub?include_prereleases" /></a>
    <a href="LICENSE"><img alt="License MIT" src="https://img.shields.io/badge/license-MIT-blue" /></a>
    <img alt="Platforms" src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS-lightgrey" />
    <img alt="Status beta" src="https://img.shields.io/badge/status-beta-orange" />
  </p>
  <p><strong>简体中文</strong> | <a href="README.en.md">English</a></p>
  <p><a href="https://github.com/xiyuxiao1314/ToolHub/releases/tag/v0.3.0-beta.15">下载 v0.3.0-beta.15</a> · <a href="#界面预览">界面预览</a> · <a href="#接入-ai-agent">Agent 接入</a> · <a href="#从源码构建">源码构建</a> · <a href="https://github.com/xiyuxiao1314/ToolHub/issues">反馈问题</a></p>
</div>

[![M8ven Score](https://m8ven.ai/badge/mcp/xiyuxiao1314-toolhub-q0hzms?v=605fc85d6d6538d906e384fc8a7e66c1)](https://m8ven.ai/mcp/xiyuxiao1314-toolhub-q0hzms?s=readme)

## 为什么做 ToolHub

当你让 Agent 压缩视频、处理 PDF 或运行一个项目时，它可能重新寻找 FFmpeg、安装 Python，或者留下一个散落在项目目录中的启动脚本。工具越多、Agent 越多，本机已经具备的能力反而越难被看见。

ToolHub 把本机工具整理成可查询的目录：在哪里、版本是什么、属于哪个环境、提供什么能力、当前是否可用。人通过桌面界面查看和管理，Agent 通过本地 MCP 或 CLI 查询。你创建的应用可以进入“程序架”，通用的工作方法可以保存为 Skill，能力包则把流程说明和工具依赖一起分享。

ToolHub 使用已有工具，工具发现不依赖 AI 服务；它不会自动下载 FFmpeg 或安装语言环境；工具发现保持只读，产物清理仅按你选定的管理范围和优先级规则执行。Agent 接入后需要遵循自己的任务指引，ToolHub 不能强制所有 Agent 改变工具选择习惯。

## 界面预览

工具、程序、Skill 和市场截图来自 **v0.3.0-beta.1 Windows 发布版**；产物页来自新增功能的 Windows 原生验收环境。所有截图使用独立演示或测试数据。当前桌面界面为简体中文；点击图片可查看原图。

### 工具总览

把多个安装实例按工具合并，通过分类、搜索和分页定位工具；右侧查看版本、路径、环境与信任状态。

![ToolHub 工具总览：工具分组、分页与 Git 实例详情](docs/images/tools.png)

### 程序架

集中管理文件和命令两种启动入口，保留工作目录，支持收藏、后台启动和打开目录。图中的项目入口为演示样例。

![ToolHub 程序架：文件与命令入口、收藏和工作目录](docs/images/programs.png)

### 通用 Skill 库

查看可跨 Agent 复用的流程，核对输入输出、适用平台、权限声明与本机工具依赖，再复制给 Agent 使用。

![ToolHub Skill 库：视频处理流程、适用范围与依赖检查](docs/images/skills.png)

### 能力包市场

浏览内置能力包，预览流程与依赖检查结果，确认后加入自己的 Skill 库，或复制、导出分享。

![ToolHub 能力包市场：分类目录、视频处理流程与本机依赖](docs/images/market.png)

### 产物包

按任务查看临时文件、测试记录与备份，依据优先级决定去留，并保留回收结果和判断理由。图中均为一次性验收文件。

![ToolHub 产物页：分级文件包、管理范围与系统回收站结果](docs/images/artifacts.png)

### 扩展工作台

八个官方功能可独立装卸；第三方包可新增导航、交互页和主题。本节截图来自 v0.3.0-beta.3 Windows 独立验收实例；这些扩展工作台能力已包含在当前 beta.15 发布中。

![扩展工作台：官方模块、安装管理和界面恢复](docs/images/extension-workbench.png)

![石墨主题：顶部导航和紧凑布局](docs/images/extension-theme.png)

### 设计台与 Agent 接口更新

设计台是可选扩展，支持组合视觉方向、布局、导航、封面/字体和动效；Web / Android / 桌面预览有各自的外壳与重排。同步导出 JSON、可运行 HTML 和 Agent 设计说明，并保存本机预设。下载 [设计台 0.2.0](https://github.com/xiyuxiao1314/ToolHub-Extensions/releases/tag/design-studio-v0.2.0)，在“扩展”中导入；需要 beta.6 或更高版本。

![设计台：组合、实时预览与平台参数](docs/images/design-studio.png)

19 个 MCP 工具现已全部提供四项行为标注，协议测试使用独立注册表逐项调用。查询会保存 Agent 最近活动时间，因此采用保守的非严格只读标记；详见 [MCP 行为标注与外部报告说明](docs/development/MCP-ANNOTATIONS.md)。

## beta.15 更新

新增设置中的软件更新：自动检查、稳定/预览通道、下载与取消、签名校验、安装并重启，以及维护与启动失败恢复。旧版需手动安装一次引导版本。详见 [版本说明](docs/releases/v0.3.0-beta.15.md) 和 [更新机制](docs/development/UPDATES.md)。

## beta.13 更新

新增服务监控、稳定进程跟踪、默认浏览器打开服务地址和可调刷新间隔；Skill 支持完整目录收录、逐宿主分发与冲突记录。系统 cURL 原生核验及最新稳定候选选择继续受执行策略约束。详见 [版本说明](docs/releases/v0.3.0-beta.13.md)。

## 当前功能

| 模块 | 已实现的功能 |
| --- | --- |
| 扩展工作台 | 两级导航、八个官方功能独立启停/装卸，第三方页面、导航、主题、布局、编辑和回滚 |
| 设计台 | 12 个视觉方向、10 类布局、平台适配、实时预览与可运行代码、Agent 说明和本机预设 |
| 工具 | 本机扫描、名称/路径/任务搜索、能力解析、版本与环境查看、可用性检查、默认路径选择 |
| 项目依赖 | 从明确选定的项目发现 Electron，区分完整安装与缺失包/二进制，多项目、多版本及路径去重 |
| CLI 扩展 | FFmpeg 媒体面板，核心负责文件选择、参数预览、单次确认与后台任务 |
| 存储维护 | 预览并清理可重建缓存，回收过期安装包，保护当前/回退/被引用版本 |
| 列表 | 按工具合并或显示安装实例，分类筛选，每页 6 / 12 / 24 项，分页和每页数量记忆 |
| 实用程序 | 识别 FFmpeg、FFprobe、7-Zip、ImageMagick、Pandoc、Tesseract、Poppler 等媒体、文档与自动化工具 |
| 产物 | 按任务组成文件包、管理目录只读扫描、勾选收录、低/中/高优先级、5 分钟撤销期、系统回收站和清理历史 |
| 服务监控 | 官方可卸载扩展；已登记服务与子进程、原生图标、端口、手动停止/重启、明确设置运行时限；代理只读观察。详见 [说明](docs/development/SERVICE-MONITOR.md) |
| 程序架 | 文件或命令入口、工作目录、参数、收藏、后台启动、打开目录、失效路径提示 |
| Agent 提交 | 通过 MCP 提交新应用的启动入口，进入待确认列表，用户勾选并审核后收录 |
| 智能体 | 宿主检测、已配置连接和历史握手/调用记录，接入模板与 MCP 连接检查 |
| 环境 | 查看工具所属环境、重复安装和运行时；不自动删除或合并环境 |
| Skill 库 | 导入可复用的通用流程，检查平台、宿主依赖和本机工具依赖；通过 MCP 查找与读取 |
| 市场 | 8 个随包附带的通用能力包，预览说明与依赖，明确确认后收录，导入与导出分享 |
| 任务与授权 | 受策略约束的工具执行、默认开启的自动批准开关、待审批请求、后台任务状态/取消、活动记录 |
| 设置 | [工作台迁移](docs/development/WORKBENCH-MIGRATION.md)、显示选项、Windows 当前用户的登录自启动设置与诊断 |

同一工具的不同安装路径分别计为安装实例；“CLI”“Runtime”等分类标签可以重叠，因此分类数量不能相加得到总数。

### Agent 的一次使用流程

```text
用户提出任务
    ↓
Agent 查询 ToolHub：本机已有工具 / 通用 Skill / 对应能力
    ↓
检查真实实例、路径、依赖和权限
    ↓
按策略执行；需要时提交桌面审批
    ↓
完成应用后，提交启动入口到“待确认”
    ↓
用户勾选、核对，再收录到程序架
```

### 按任务管理产物

新增“产物”导航，以任务为单位登记测试脚本、临时输出和备份。选择管理目录后只读扫描历史残留，勾选才收录，默认高优先级。Agent 可通过四个固定 MCP 接口登记、查询、标记完成和提交中优先级判断。

| 优先级 | 清理条件 |
|---|---|
| 低 | 任务成功完成，明确标记不再需要；等待 5 分钟后自动回收 |
| 中 | 完成后由接入的 Agent 检查用途和依赖，提交理由；等待 5 分钟后回收 |
| 高 | 人工保留或手动移入回收站，Agent 不能降级或删除 |

自动清理只在用户选定且启用的管理目录内进行；人工保留优先。所有清理调用系统回收站，不提供永久删除或失败后的删除兜底。文件改变、已知引用或占用会暂缓。扫描不能证明 Agent 来源，也不能代替依赖判断。Windows 已做真实回收站验证；macOS Finder 适配仍需原机验证。此功能已包含在 v0.3.0-beta.13 发布包中。

完整流程和接口见 [产物管理](docs/development/ARTIFACTS.md)。

### 工具执行自动批准

Windows 的“自动批准工具执行”默认开启：已信任且策略允许的工具可以按 Agent 提交的本次准确参数执行，桌面无需一直打开。你可以在设置中关闭；关闭后需要实际审批。未知或已阻止的工具、拒绝规则和宿主权限依然生效。程序入口仍须用户勾选收录，产物范围与人工保留规则独立执行。macOS 受控工具执行仍暂不可用。

### 通用 Skill 与市场

共享 Skill 是可以被不同 Agent 理解的流程说明，例如“使用已有 FFmpeg 压缩视频”，包含输入、输出、平台、工具依赖和权限声明。ToolHub 不会扫描并注册每个 Agent 的私有 Skill，也不会把某个宿主专属的图像生成、浏览器或插件 API 当作其他 Agent 都能使用的能力。

市场当前是随应用发布的本地能力包目录，可导入、预览、收录和分享 `.toolhub-skill.json`。内置包涉及媒体压缩/探测、音频提取、图片转换、PDF 文本/OCR、文档转换、归档解压和 CSV 数据检查。应用内没有账号、付费内容或自动安装依赖；另有公开的 [扩展目录](https://github.com/xiyuxiao1314/ToolHub-Extensions)，支持浏览筛选后明确导入。

当前 beta.15 已采用扩展工作台架构：工具、程序、产物、环境、Skill、市场和任务成为默认启用的八个官方功能扩展，可安装、停用、卸载、编辑和回滚；卸载保留用户数据。独立 v2 包可以增加导航和 HTML/CSS/JavaScript 页面，也可以更换主题、导航布局和密度。智能体接入、权限和恢复入口保留在核心。参见 [扩展开发与使用说明](docs/development/EXTENSIONS.md)。

扩展架构已随 beta.6 发布。第三方页面使用受限 SDK，不能直接启动程序或清理文件，任意本机后台插件尚不支持。

Agent 上下文也已优化：MCP 搜索默认返回 5 条摘要，完整信息按需查询，接入 Skill 的配置和高级流程分开读取。具体测量与边界见 [MCP 上下文优化](docs/development/MCP-CONTEXT.md)。

## 下载与平台支持

当前开源预览版为 **v0.3.0-beta.15**。所有文件在 [GitHub Releases](https://github.com/xiyuxiao1314/ToolHub/releases/tag/v0.3.0-beta.15) 的 Assets 中下载。

| 你的系统 | 推荐下载 | 说明 |
| --- | --- | --- |
| Windows 10 / 11，64 位 | `ToolHub-v0.3.0-beta.15-windows-x64.zip` | 桌面、CLI、daemon 和能力包；本机原生验证 |
| Mac，Apple Silicon（M 系列） | `ToolHub-v0.3.0-beta.15-macos-arm64.dmg` | macOS 13+；预览支持，另附 ZIP |
| Mac，Intel | `ToolHub-v0.3.0-beta.15-macos-x64.dmg` | macOS 13+；预览支持，另附 ZIP |
| 只需 CLI / MCP 服务 | `ToolHub-CLI-v0.3.0-beta.15-<平台>.zip` | 包含 CLI 和配对 daemon，不含桌面审批界面 |
| 独立扩展与源码 | [ToolHub-Extensions Releases](https://github.com/xiyuxiao1314/ToolHub-Extensions/releases) | 设计台、FFmpeg、主题与页面包单独发布，安装前可审阅源码 |
| 校验文件 | `SHA256SUMS.txt` | 对照 SHA-256 检查下载文件完整性 |

Windows 与 macOS 共用代码、数据模型和 MCP 接口，部分桌面能力仍有平台差异：

| 能力 | Windows | macOS |
| --- | --- | --- |
| 工具发现、注册、能力解析、CLI / MCP | 支持 | 支持；以 CI 原生构建与测试为依据 |
| 桌面列表、通用 Skill、能力包市场 | 支持 | 预览支持 |
| 原生文件/目录选择、能力包保存 | 支持 | 原生 AppleScript 对话框 |
| 程序后台启动 | `.exe/.bat/.cmd/.lnk/.ps1` 和 CMD 命令 | 可执行文件、`.sh/.command` 和 sh 命令；`.app` 整体入口暂不支持 |
| 在工具目录打开终端 | CMD | Terminal；系统可能要求允许自动化控制 Terminal |
| 程序“终端启动” | 支持 | 暂不支持；可后台启动或自行在终端运行 |
| 受控工具执行 / 执行审批（CLI、MCP） | 支持 | 暂不支持；身份绑定启动未实现，不降级为普通路径执行 |
| 产物生命周期与回收 | Windows 原生回收站已验收 | Finder Trash 适配；实体 Mac 交互未验收 |
| 登录自启动、原生 EXE 图标提取 | 支持 | 暂不支持 |
| 项目程序默认扫描范围 | 本地固定/可移动磁盘，过滤系统与依赖目录 | 用户主目录；可显式选择项目目录 |

macOS 可查询工具、Skill 与能力包并使用程序架；`execute_tool` 和执行审批明确返回不可用，不会绕过可执行文件身份校验。Agent 如需直接调用查询到的工具，仍须遵守自身宿主的执行权限。

macOS 包由 GitHub 的 macOS 环境生成；发布时记录构建与测试结果。尚无实体 Mac 上的完整交互验收。Linux、Windows ARM64、移动端暂不提供发布包。

### Windows 使用

1. 下载桌面 ZIP，解压到一个准备长期保留的位置。
2. 双击 `toolhub-desktop.exe`。请保留同目录的 `toolhubd.exe`、`toolhub.exe`、`skills` 等文件。
3. 打开“工具”，点击“扫描本机”。扫描是只读发现，未知程序不会被自动执行版本检查。
4. 需要收录项目启动方式时，在“程序”中选择文件/工作目录，或扫描候选后勾选保存。

需要桌面快捷方式和版本化安装时，可以用 **PowerShell 7** 在解压目录执行：

```powershell
./install-local.ps1 -VerifyOnly
./install-local.ps1
```

安装到当前用户的 `%LOCALAPPDATA%\ToolHub\versions`，保留已有用户数据。登录自启动需要在设置中主动开启；安装脚本只迁移已经存在的 ToolHub 登录任务。它不会自动配置所有 Agent。可选 `-UpdateCodexMcp` 只用于明确更新现有 Codex 的 ToolHub MCP 项。

Windows 需要 Microsoft Edge WebView2 Runtime。通常系统已安装；缺失时使用 [微软官方 WebView2 下载页](https://developer.microsoft.com/en-us/microsoft-edge/webview2/)。本预览版 Windows 可执行文件未购买代码签名证书，可能出现系统发布者提示，请核对来源与校验值。

### macOS 使用

1. 按芯片选择 DMG，打开后把 `ToolHub.app` 拖到 Applications。
2. 启动 ToolHub；CLI 位于 `/Applications/ToolHub.app/Contents/MacOS/toolhub`。
3. 配置 MCP 时使用该 CLI 的绝对路径。移动应用后需要更新宿主中的路径并重载连接。

应用使用 ad-hoc 签名，**没有 Apple Developer 签名与公证**。若系统阻止打开，请核对官方 Release 和 SHA-256，再通过系统“隐私与安全性”中的允许打开流程处理；不需要关闭系统整体安全检查。

## 接入 AI Agent

ToolHub 提供 **本地 stdio MCP**，任何实现兼容 MCP 的客户端都可以接入。已提供 Codex、MiMo / OpenCode、Claude Code / Desktop、Cursor、Gemini CLI、Copilot、VS Code 等宿主模板。模板和检测只代表配置适配，不能证明某个宿主已成功调用；以连接测试与实际工具调用为准。

最方便的方式：打开“智能体 → 接入说明”，复制当前安装的连接信息和接入任务指引给 Agent。指引会要求保留其他宿主配置、使用正确的 CLI 路径、检查握手和工具列表。

### 常见 JSON 格式

将下列内容合并到宿主配置中，替换路径；不同客户端的配置文件位置与启用方式以客户端文档为准。

```json
{
  "mcpServers": {
    "toolhub": {
      "command": "C:\\Tools\\ToolHub\\toolhub.exe",
      "args": ["mcp", "serve"]
    }
  }
}
```

macOS 的 command 改为 `/Applications/ToolHub.app/Contents/MacOS/toolhub`。CLI 和 daemon 必须保持配对。桌面用户应配置桌面包里的 CLI；不要同时用另一个目录的 CLI-only 包启动同一用户服务，服务会检查配对 daemon 的路径与身份。Agent 的只读查询不要求桌面窗口一直打开，交互审批则需要桌面。

### Codex TOML

```toml
[mcp_servers.toolhub]
command = 'C:\Tools\ToolHub\toolhub.exe'
args = ["mcp", "serve"]
```

### MiMo / OpenCode JSONC

它们使用本地 `command` 数组，不是上面的 command / args 分离格式：

```json
{
  "mcp": {
    "toolhub": {
      "type": "local",
      "command": ["C:\\Tools\\ToolHub\\toolhub.exe", "mcp", "serve"],
      "enabled": true
    }
  }
}
```

VS Code 使用 `servers` 结构；桌面接入说明内有对应模板。配置后重载 MCP 连接或开启新会话。

### 接入 Skill

[toolhub-integration/SKILL.md](skills/toolhub-integration/SKILL.md) 是通用接入指引。支持 Skill 的宿主可把它安装在自己的 Skill 目录，不支持 Skill 的宿主可把它作为任务指引。填写本机安装路径后，要求 Agent：先搜索工具或解析能力，检查实例，再按权限使用；完成应用后提交待确认入口。

网关公开 19 个固定元工具，避免把每个软件都展开成一个 MCP 工具：

| 用途 | MCP 工具 |
| --- | --- |
| 发现与检查 | `search_tools`、`resolve_capability`、`inspect_tool`、`list_environments` |
| 执行与审批 | `execute_tool`、`request_execution_approval` |
| 后台任务 | `get_task`、`cancel_task` |
| 通用 Skill | `search_skills`、`inspect_skill` |
| 产物包 | `register_artifact_package`、`list_artifact_packages`、`complete_artifact_package`、`review_artifact_package` |
| Skill 可选同步 | `offer_skill_sync` |
| 服务观察（Windows） | `register_service`、`list_services` |
| 项目应用 | `propose_program`、`search_programs` |

宿主名称与历史记录用于显示，不能授予执行权限。`propose_program` 只提交声明，不会保存、启动或信任该程序；共享给 Agent 的程序信息也不等于执行授权。

## CLI 示例

Windows PowerShell：

```powershell
$toolhubPath = 'C:\Tools\ToolHub\toolhub.exe'
& $toolhubPath --version
& $toolhubPath --json status
& $toolhubPath --json scan --mode quick
& $toolhubPath --json search ffmpeg
& $toolhubPath --json resolve media.video.transcode
& $toolhubPath --json env list
& $toolhubPath --json skill list
& $toolhubPath doctor
```

macOS Terminal：

```sh
toolhub_bin='/Applications/ToolHub.app/Contents/MacOS/toolhub'
"$toolhub_bin" --json status
"$toolhub_bin" --json search ffmpeg
"$toolhub_bin" --json resolve media.video.transcode
"$toolhub_bin" mcp serve
```

实例 ID 来自查询结果。执行受策略、工作目录、实例完整性与必要的用户审批约束；`--json` 便于 Agent 解析。完整参数查看 `toolhub --help` 和各子命令 `--help`。

## 本机数据与安全边界

- 注册表、程序入口、Skill 元数据默认保存在用户目录 `~/.toolhub/registry.sqlite`，能力包缓存也保存在该数据目录下。删除应用不等于删除用户数据。
- 扫描不自动安装、删除、修改 PATH 或提升权限。未知可执行文件不会为了“识别版本”被自动运行。
- 文件选择/候选勾选发生在编辑与收录之前。扫描依据项目标记和入口形态，**不能仅凭文件证明它由 AI 创建**。
- 工具执行采用本地连接身份验证、实例检查、策略和绑定到具体调用的一次性审批；发现工具、导入 Skill 或声明权限都不自动授权执行。
- 子进程使用清理后的环境；ToolHub 的权限约束覆盖自己的接口，不能替代 Agent 宿主自己的 shell 权限或操作系统沙箱。
- Skill 和外部能力包是未受信任的说明文本，导入不执行安装钩子。通用性检查依据声明和已知宿主引用，不能证明任意文本安全或完全可移植。
- 数据以本机为中心；可选 AI 辅助流程与用户主动导出有独立边界。分享前检查待导出的内容。

更多实现约束见 [SECURITY.md](SECURITY.md)。请勿把自己的注册表数据库、Agent 配置、API Key 或日志作为源码上传。

开发缓存和旧安装包可用 [存储维护命令](docs/development/STORAGE.md) 先预览再清理。默认保留当前、回退及仍被引用的版本；历史包进入回收站，Cargo 缓存可重新生成。

## 从源码构建

技术栈：Rust / Tokio / SQLite 核心，Tauri 2 桌面，React / TypeScript 前端，独立 stdio MCP 网关与 TypeScript SDK。

要求：Rust 1.90+（推荐当前 stable）、Node.js 22+、对应平台的原生开发工具。Windows 安装 Visual Studio C++ Build Tools 和 WebView2；macOS 安装 Xcode Command Line Tools。详见 [Tauri 官方前置条件](https://v2.tauri.app/start/prerequisites/)。

```sh
git clone https://github.com/xiyuxiao1314/ToolHub.git
cd ToolHub
npm ci --prefix apps/desktop/ui
npm run build --prefix apps/desktop/ui
cargo build --release -p toolhub-cli -p toolhub-daemon -p toolhub-desktop --locked
```

Windows 产物为 `target/release/toolhub-desktop.exe`、`toolhubd.exe`、`toolhub.exe`；macOS 省略 `.exe`。

验证与打包：

```sh
cargo test --release --workspace --locked -- --test-threads=1
node --test packages/sdk-typescript/test/client.test.js
python scripts/package-release.py --platform windows-x64
# 在对应架构的 Mac 上：--platform macos-arm64 或 --platform macos-x64
```

打包脚本要求 Python 3.11+，使用已生成的原生二进制，输出到 `dist/release/<平台>`，不修改用户配置。每次使用空的输出目录；macOS 包必须在 macOS 上生成。GitHub Actions 自动执行三种原生平台构建、测试与资产上传，见 [发布工作流](.github/workflows/release.yml)。

### 代码结构

```text
apps/daemon/          本机服务、策略执行、任务与程序入口
apps/cli/             CLI 与 MCP stdio 入口
apps/desktop/         Tauri 桌面和 React UI
crates/               领域模型、扫描识别、注册表、解析、IPC、MCP、Skill 等
packages/sdk-typescript/  TypeScript 客户端
skills/               接入 Skill、通用 Skill 示例、市场能力包
schemas/              可交换格式的 JSON Schema
scripts/              本机安装、验证、原生发布打包
docs/                 系统设计、实现说明、历史开发与验证记录
```

[系统设计](docs/design/TOOLHUB_SYSTEM_DESIGN.md) 描述完整产品方向，其中部分目标尚未实现；当前功能以本 README 与 [版本说明](docs/releases/v0.3.0-beta.13.md) 为准。

## 已知限制与后续方向

这是 beta 预览版，跨宿主实际兼容性和 macOS 桌面交互仍需更多用户反馈。应用内更新从 beta.15 开始提供，需要发布者提供签名清单；没有在线能力包索引或操作系统签名的安装程序，不会自动解决缺失依赖。宿主检测只读取已知用户配置位置，项目覆盖、远程 MCP 和自定义路径可能需要手动确认。

后续重点是扩展工作台的 macOS 原生验收与功能对齐、发布签名、更明确的工具能力与依赖诊断、能力包版本与来源管理。欢迎贡献更多本机工具识别规则、可复用 Skill 和真实宿主兼容性结果。

## 参与贡献

请提交 [Issue](https://github.com/xiyuxiao1314/ToolHub/issues) 或 Pull Request。Bug 报告请附版本、系统/架构、复现步骤、预期与实际行为；先移除账号、令牌、私人文件路径和敏感输出。改动保持领域模型集中、发现只读和审批边界不变，并补充与行为相关的测试。

## 许可证

ToolHub 源码以 [MIT License](LICENSE) 开源。第三方依赖保持各自许可证；ToolHub 发布包不附带 FFmpeg、Python、Node.js 等被发现的软件，也不授予它们的再分发权。品牌资源和第三方依赖说明见 [NOTICE](NOTICE)。


### FFmpeg 媒体工坊扩展

扩展目录新增 [FFmpeg 媒体工坊](extensions/examples/ffmpeg.toolhub-extension.json)，安装后增加独立导航，可压缩视频、转成 MP4、提取 M4A 音频。核心负责选择文件、预览参数、逐次确认、后台任务与取消，扩展提供操作声明及 Agent 通用流程。不会下载 FFmpeg，首次使用需核对本机安装实例的信任。Windows 支持受控执行；macOS 仅预览/查询。此扩展宿主能力已包含在 beta.6；示例包在扩展目录中，需要明确安装。完整接口及限制见 [扩展文档](docs/development/EXTENSIONS.md)。


[独立扩展目录 / ToolHub-Extensions](https://github.com/xiyuxiao1314/ToolHub-Extensions) 提供分类、标签、平台筛选与可核对的扩展 JSON。桌面扩展管理中可直接打开社区仓库。

项目工具依赖发现 / Project dependency discovery: [Electron adapter](docs/development/PROJECT_DEPENDENCIES.md) (beta.6).


### Skill 收录与分发（本地 beta.10）

当前 Agent 先完成安装，ToolHub 再提供可选同步。记录来源、版本、分发目标与结果；新安装的智能体可从已有 Skill 中选择补发。支持完整目录、按需依赖检查和本地修改冲突保护，详见 [使用说明](docs/development/SKILL-DISTRIBUTION.md)。


### 应用内更新（beta.15）

在“设置 → 软件更新”中检查版本、下载更新、取消下载，验证完成后点击“安装并重启”。启动时自动检查默认开启，也可关闭；支持稳定版和预览版通道。自动检查不会自动重启。

更新使用官方 GitHub Release 的完整桌面包，校验 Ed25519 签名、平台、版本和 SHA-256，桌面、CLI、后台服务与内置资源一起更新。运行中的任务会阻止安装，已有服务和用户库保留；新版本启动交接失败时尝试恢复旧版本。Windows 使用当前用户的版本目录，无需管理员安装。

beta.13 及更早版本需要先手动安装一次带更新入口的版本。此功能需要发布者上传签名更新元数据；当前源码包含 Windows 和 macOS 实现，macOS 原生更新尚需验收。详细机制和发布者配置见 [应用内更新](docs/development/UPDATES.md)。
