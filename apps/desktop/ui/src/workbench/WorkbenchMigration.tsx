import { useRef, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { rpc, type Installed } from './host'
import {
  makeMigrationDocument, MAX_MIGRATION_BYTES, parseMigration, planPreferenceRestore, prepareDisplayExport,
  type Appearance, type DisplayPreferences, type MigrationInput, type ToolDisplay,
} from './migration'
import { checkedBundle, exportExtensions, loadExportSkills, previewLibrary, restoreTargets, type RestoredSkillStatus } from './migrationIO'
import type { NavigationPrefs } from './navigation'
import './migration.css'

export type MigrationNavigation = {
  navigation: NavigationPrefs
  restoreNavigation: (patch: NonNullable<DisplayPreferences['navigation']>) => void
  reloadAppearance: () => Promise<void>
}

type Props = MigrationNavigation & {
  toolDisplay: ToolDisplay
  restoreToolDisplay: (tools: ToolDisplay) => void
  notify: (message: string) => void
}

type ExportDraft = Awaited<ReturnType<typeof loadExportSkills>> & ReturnType<typeof exportExtensions> & {
  display: ReturnType<typeof prepareDisplayExport>
}
type ImportDraft = Awaited<ReturnType<typeof previewLibrary>> & {
  name: string
  input: MigrationInput
  display: ReturnType<typeof planPreferenceRestore>
}

const preferenceLabels: Record<string, string> = {
  layout: '导航位置', density: '显示密度', theme_id: '主题',
  pins: '固定的扩展页面', collapsed: '收起二级导航',
  show_hidden: '显示隐藏工具', grouped: '按工具合并安装实例', page_size: '工具列表每页数量',
}
const preferenceValues: Record<string, string> = {
  left: '左侧', right: '右侧', top: '顶部', comfortable: '宽松', compact: '紧凑',
}
const skillStatus: Record<string, string> = {
  ready: '可恢复', conflict: '同 ID 内容不同，保留目标机版本',
  already_added: '内容相同，跳过', unsupported: '此设备平台不适用',
  missing: '目标机缺失，包内只有清单', different: '版本不同，保留目标机版本',
  matches: '已存在', recorded: '目标机已有相同 ID，内容待核对',
  extension_owned: '此 ID 由目标机的扩展提供',
}
const extensionStatus = {
  missing: '目标机缺失，请在扩展中心安装',
  different: '版本或内容不同，保留目标机版本',
  state_difference: '启停状态不同，保留目标机状态',
  matches: '已匹配',
}

function preferenceRows(preferences: DisplayPreferences) {
  return Object.entries(preferences).flatMap(([group, fields]) =>
    Object.entries(fields).map(([field, value]) => ({ group, field, key: group + '.' + field, value })),
  )
}

function displayValue(value: unknown) {
  if (Array.isArray(value)) return value.join('、')
  if (value === null) return '默认'
  if (typeof value === 'boolean') return value ? '开启' : '关闭'
  return preferenceValues[String(value)] ?? String(value)
}

function selectedPreferences(preferences: DisplayPreferences, selected: Set<string>) {
  const groups: Record<string, Record<string, unknown>> = {}
  for (const row of preferenceRows(preferences)) {
    if (selected.has(row.key)) (groups[row.group] ??= {})[row.field] = row.value
  }
  return makeMigrationDocument(groups, [], []).preferences
}

function BundleDetails({ bundle }: { bundle: Record<string, unknown> }) {
  const { instructions, ...metadata } = bundle
  return <>
    <pre>{String(instructions ?? '')}</pre>
    <details><summary>查看随正文迁移的声明</summary><pre>{JSON.stringify(metadata, null, 2)}</pre></details>
  </>
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

function changeSelection(values: Set<string>, key: string, checked: boolean) {
  const next = new Set(values)
  if (checked) next.add(key)
  else next.delete(key)
  return next
}

export default function WorkbenchMigration({
  navigation, restoreNavigation, reloadAppearance, toolDisplay, restoreToolDisplay, notify,
}: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [exportDraft, setExportDraft] = useState<ExportDraft | null>(null)
  const [importDraft, setImportDraft] = useState<ImportDraft | null>(null)
  const [includeDisplay, setIncludeDisplay] = useState(true)
  const [includeSkills, setIncludeSkills] = useState(true)
  const [includeExtensions, setIncludeExtensions] = useState(true)
  const [exportBodies, setExportBodies] = useState(new Set<string>())
  const [importFields, setImportFields] = useState(new Set<string>())
  const [importSkills, setImportSkills] = useState(new Set<string>())
  const [result, setResult] = useState<string[]>([])
  const fileInput = useRef<HTMLInputElement>(null)

  const run = async (operation: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try { await operation() }
    catch (failure) { setError(errorText(failure)) }
    finally { setBusy(false) }
  }

  const openExport = () => run(async () => {
    setImportDraft(null)
    setResult([])
    const [appearance, installed, library] = await Promise.all([
      rpc('extension.preferences') as Promise<Appearance>,
      rpc('extension.list') as Promise<Installed[]>,
      loadExportSkills(),
    ])
    setIncludeDisplay(true)
    setIncludeSkills(true)
    setIncludeExtensions(true)
    setExportBodies(new Set())
    const display = prepareDisplayExport({ appearance, navigation, tools: toolDisplay })
    setExportDraft({ display, ...exportExtensions(installed), ...library })
  })

  const saveExport = () => run(async () => {
    if (!exportDraft) return
    const preferences = includeDisplay ? exportDraft.display.preferences : {}
    const skills = includeSkills ? exportDraft.skills.map(({ reference, body }) =>
      body && exportBodies.has(reference.id) ? { ...reference, bundle: body.bundle } : reference,
    ) : []
    const extensions = includeExtensions ? exportDraft.extensions : []
    const contents = JSON.stringify(makeMigrationDocument(preferences, skills, extensions), null, 2)
    const saved = await invoke<string | null>('save_workbench_migration', { contents })
    if (saved) {
      setExportDraft(null)
      notify('工作台迁移包已保存')
    }
  })

  const openImport = (file: File) => run(async () => {
    setExportDraft(null)
    setImportDraft(null)
    setResult([])
    if (file.size > MAX_MIGRATION_BYTES) throw new Error('迁移文件超过 8 MB')
    const input = parseMigration(await file.text())
    const installed = await rpc('extension.list') as Installed[]
    const library = await previewLibrary(input.document, installed)
    const display = planPreferenceRestore(input.document.preferences, restoreTargets(installed, navigation.pins))
    setImportFields(new Set(preferenceRows(display.preferences).map(row => row.key)))
    setImportSkills(new Set())
    setImportDraft({ name: file.name, input, display, ...library })
  })

  const applyImport = () => run(async () => {
    if (!importDraft) return
    const selection = selectedPreferences(importDraft.display.preferences, importFields)
    const installed = await rpc('extension.list') as Installed[]
    const display = planPreferenceRestore(selection, restoreTargets(installed, navigation.pins))
    const messages = display.skipped.map(row => '跳过 ' + row.id + ' · 目标机状态已变化')
    const apply = async (name: string, operation: () => void | Promise<void>) => {
      try {
        await operation()
        messages.push(name + '已恢复')
      } catch (failure) {
        messages.push(name + '恢复失败 · ' + errorText(failure))
      }
    }
    const { appearance, navigation: layout, tools } = display.preferences
    if (appearance) await apply('主题与布局', async () => {
      await rpc('extension.preferences', { settings: appearance, merge: true })
      await reloadAppearance()
    })
    if (layout) await apply('导航偏好', () => restoreNavigation(layout))
    if (tools) await apply('工具列表偏好', () => restoreToolDisplay(tools))

    const changed = new Map<string, Exclude<RestoredSkillStatus, 'added'>>()
    for (const row of importDraft.skills) {
      if (row.status !== 'ready' || !importSkills.has(row.reference.id)) continue
      const id = row.reference.id
      try {
        const response = await checkedBundle(row.reference, true)
        const status = response.status === 'added' ? 'already_added' : response.status
        messages.push(id + ' · ' + (response.status === 'added' ? '已加入 Skill 库' : skillStatus[status] ?? '已跳过'))
        changed.set(id, status)
      } catch (failure) {
        messages.push(id + ' · 恢复失败 · ' + errorText(failure))
      }
    }
    setImportDraft({
      ...importDraft,
      skills: importDraft.skills.map(row => ({ ...row, status: changed.get(row.reference.id) ?? row.status })),
    })
    setImportSkills(previous => new Set([...previous].filter(id => !changed.has(id))))
    setResult(messages)
  })

  const canSave = includeDisplay || (includeSkills && !!exportDraft?.skills.length)
    || (includeExtensions && !!exportDraft?.extensions.length)
  const canApply = importFields.size > 0 || importSkills.size > 0

  return <section className="workbench-migration setting-row" aria-labelledby="workbench-migration-title">
    <div>
      <h3 id="workbench-migration-title">工作台迁移</h3>
      <p className="muted">迁移界面偏好、通用 Skill 和扩展清单。本机路径、密钥和执行权限留在当前设备。</p>
    </div>
    <div className="migration-actions">
      <button className="btn btn-primary" disabled={busy} onClick={() => void openExport()}>导出迁移包</button>
      <button className="btn" disabled={busy} onClick={() => fileInput.current?.click()}>选择迁移文件</button>
      <input ref={fileInput} type="file" accept=".json,application/json" hidden aria-label="选择工作台迁移文件"
        onChange={event => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (file) void openImport(file)
        }}/>
    </div>
    {busy && <p className="muted" role="status">正在处理迁移…</p>}
    {error && <p className="migration-warning" role="alert">{error}</p>}

    {exportDraft && <div className="migration-preview" aria-label="导出内容">
      <h4>选择导出内容</h4>
      <label className="migration-choice"><input type="checkbox" checked={includeDisplay} disabled={busy}
        onChange={event => setIncludeDisplay(event.target.checked)}/>界面偏好</label>
      <label className="migration-choice"><input type="checkbox" checked={includeSkills && !!exportDraft.skills.length}
        disabled={busy || !exportDraft.skills.length} onChange={event => setIncludeSkills(event.target.checked)}/>
        {exportDraft.skills.length} 项通用 Skill 清单</label>
      <label className="migration-choice"><input type="checkbox" checked={includeExtensions && !!exportDraft.extensions.length}
        disabled={busy || !exportDraft.extensions.length} onChange={event => setIncludeExtensions(event.target.checked)}/>
        {exportDraft.extensions.length} 项扩展清单</label>
      {exportDraft.display.skipped > 0 && <p className="muted">有 {exportDraft.display.skipped} 项主题或固定页面标识不适合迁移，已跳过。</p>}
      {exportDraft.skipped > 0 && <p className="muted">有 {exportDraft.skipped} 个 Skill 清单条目超出格式或数量限制，已跳过。</p>}
      {exportDraft.skippedExtensions > 0 && <p className="muted">有 {exportDraft.skippedExtensions} 个扩展清单条目超出可迁移格式，已跳过。</p>}
      {exportDraft.incompleteCatalog && <p className="muted">部分能力包不可读取，可继续导出界面偏好和可用清单。</p>}
      {includeSkills && exportDraft.skills.some(skill => skill.body) && <fieldset className="migration-fields">
        <legend>离线恢复用的 Skill 正文</legend>
        <p className="muted">正文默认不加入迁移包。请核对正文和声明，确认没有个人信息、路径或密钥再勾选。</p>
        {exportDraft.skills.map(({ reference, body }) => body && <details key={reference.id}>
          <summary>{reference.id} · {body.version}</summary>
          <BundleDetails bundle={body.bundle}/>
          <label className="migration-choice"><input type="checkbox" checked={exportBodies.has(reference.id)} disabled={busy}
            onChange={event => setExportBodies(changeSelection(exportBodies, reference.id, event.target.checked))}/>
            带上此 Skill 的正文</label>
        </details>)}
      </fieldset>}
      <div className="migration-actions">
        <button className="btn btn-primary" disabled={busy || !canSave} onClick={() => void saveExport()}>保存迁移包</button>
        <button className="btn" disabled={busy} onClick={() => setExportDraft(null)}>取消</button>
      </div>
    </div>}

    {importDraft && <div className="migration-preview" aria-label="导入预览">
      <h4>导入预览</h4>
      <p className="muted migration-wrap">{importDraft.name}</p>
      {(importDraft.input.legacy || importDraft.input.ignored) && <p className="migration-warning">
        {importDraft.input.legacy ? '此文件使用旧版配置格式。' : ''}
        {importDraft.input.ignored ? '本机、执行授权及其他未支持的字段已跳过。' : ''}
      </p>}
      {preferenceRows(importDraft.display.preferences).length > 0 && <fieldset className="migration-fields">
        <legend>界面偏好</legend>
        {preferenceRows(importDraft.display.preferences).map(row => <label className="migration-choice" key={row.key}>
          <input type="checkbox" checked={importFields.has(row.key)} disabled={busy}
            onChange={event => setImportFields(changeSelection(importFields, row.key, event.target.checked))}/>
          <span>{preferenceLabels[row.field]} <span className="muted">· {displayValue(row.value)}</span></span>
        </label>)}
      </fieldset>}
      {importDraft.display.skipped.length > 0 && <ul className="migration-list">
        {importDraft.display.skipped.map(row => <li key={row.kind + row.id}>
          {row.kind === 'theme' ? '主题' : '固定页面'} {row.id} · {row.kind === 'pin_limit' ? '已达到固定数量上限' : '目标机不可用'}
        </li>)}
      </ul>}
      {importDraft.skills.length > 0 && <fieldset className="migration-fields">
        <legend>Skill</legend>
        {importDraft.skills.map(({ reference, status, missing }) => <div className="migration-item" key={reference.id}>
          <label className="migration-choice">
            {status === 'ready' && <input type="checkbox" checked={importSkills.has(reference.id)} disabled={busy}
              onChange={event => setImportSkills(changeSelection(importSkills, reference.id, event.target.checked))}/>}
            <strong>{reference.id}{reference.version && ' · ' + reference.version}</strong>
          </label>
          <span className="muted">{skillStatus[status]}{missing.length > 0 && ' · 本机还缺 ' + missing.join('、')}</span>
          {status === 'ready' && reference.bundle && <details><summary>查看正文和声明</summary>
            <BundleDetails bundle={reference.bundle}/></details>}
        </div>)}
      </fieldset>}
      {importDraft.extensions.length > 0 && <fieldset className="migration-fields">
        <legend>扩展清单</legend>
        <ul className="migration-list">
          {importDraft.extensions.map(({ reference, target, status }) => <li key={reference.id}>
            <strong>{reference.id}</strong> · {reference.version} · {extensionStatus[status]}
            {target && target.version !== reference.version && '（目标机 ' + target.version + '）'}
            {status === 'state_difference' && '（原机' + (reference.enabled ? '启用' : '停用') + '）'}
          </li>)}
        </ul>
      </fieldset>}
      {!canApply && result.length === 0 && <p className="muted">勾选可恢复的内容后应用，扩展清单可用于核对。</p>}
      {result.length > 0 && <div role="status"><h4>恢复结果</h4>
        <ul className="migration-list">{result.map((message, index) => <li key={index}>{message}</li>)}</ul>
      </div>}
      <div className="migration-actions">
        <button className="btn btn-primary" disabled={busy || !canApply} onClick={() => void applyImport()}>应用所选内容</button>
        <button className="btn" disabled={busy} onClick={() => setImportDraft(null)}>关闭预览</button>
      </div>
    </div>}
  </section>
}
