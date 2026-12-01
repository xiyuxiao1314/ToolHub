export const WORKBENCH_MIGRATION_SCHEMA = 'toolhub.workbench-migration/v1'
export const MAX_MIGRATION_BYTES = 8 * 1024 * 1024

export type Appearance = {
  layout?: 'left' | 'right' | 'top' | null
  density?: 'comfortable' | 'compact' | null
  theme_id?: string | null
}

export type ToolDisplay = { show_hidden?: boolean; grouped?: boolean; page_size?: 6 | 12 | 24 }
export type DisplayPreferences = {
  appearance?: Appearance
  navigation?: { pins?: string[]; collapsed?: boolean }
  tools?: ToolDisplay
}

type Requirement = { capability: string; version?: string; optional?: boolean }
export type SkillReference = {
  id: string
  version?: string
  digest?: string
  content_digest?: string
  requires?: Requirement[]
  optional?: Requirement[]
  bundle?: Record<string, unknown>
}

export type ExtensionReference = { id: string; version: string; digest: string; enabled: boolean }
export type MigrationDocument = {
  schema: typeof WORKBENCH_MIGRATION_SCHEMA
  preferences: DisplayPreferences
  skills: SkillReference[]
  extensions: ExtensionReference[]
}
export type MigrationInput = { document: MigrationDocument; legacy: boolean; ignored: boolean }

const OLD_CONFIG = 'toolhub.config/v1'
const REPORT = 'toolhub.report/v1'
const ID = /^[a-zA-Z0-9][a-zA-Z0-9._+-]{0,127}$/
const VERSION = /^v?[0-9][0-9a-zA-Z.+_-]{0,126}$/
const SKILL_VERSION = /^[\p{L}\p{N}][\p{L}\p{N}.+_ -]{0,47}$/u
const DIGEST = /^[a-f0-9]{64}$/
const CONTENT_DIGEST = /^v2:[a-f0-9]{64}$/
const REQUIREMENT_VERSION = /^[<>=~^ ]*v?[0-9*][0-9a-zA-Z.*+_-]* *$/
const CREDENTIAL = /(?:gh[pousr]_|github_pat_|sk-|sk_(?:live|test)_|xox[baprs]-)[a-z0-9_-]{16,}|AKIA[a-z0-9]{16}/i
export const TOOL_PAGE_SIZES = [6, 12, 24] as const
export const TOOL_PAGE_SIZE_KEY = 'th.tools.pageSize'
export const TOOL_GROUPED_KEY = 'th.grouped'

export function readToolPageSize() {
  const saved = Number(localStorage.getItem(TOOL_PAGE_SIZE_KEY))
  return TOOL_PAGE_SIZES.find(size => size === saved) ?? 6
}

function invalid(): never {
  throw new Error('迁移文件中的字段格式有误')
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : invalid()
}

function text(value: unknown, pattern: RegExp): string {
  return typeof value === 'string' && value.length <= 128 && pattern.test(value) && !CREDENTIAL.test(value) ? value : invalid()
}

function flag(value: unknown): boolean {
  return typeof value === 'boolean' ? value : invalid()
}

function choice<T>(value: unknown, allowed: readonly T[]): T {
  return allowed.includes(value as T) ? value as T : invalid()
}

function list<T>(value: unknown, max: number, parse: (entry: unknown) => T): T[] {
  return Array.isArray(value) && value.length <= max ? value.map(parse) : invalid()
}

function unique<T extends { id: string }>(items: T[]): T[] {
  if (new Set(items.map(item => item.id)).size !== items.length) invalid()
  return items
}

function readDocument(value: Record<string, unknown>): MigrationInput {
  let ignored = false
  function read(raw: unknown, fields: string[]) {
    const item = record(raw)
    if (Object.keys(item).some(field => !fields.includes(field))) ignored = true
    return item
  }
  const readRequirements = (value: unknown) => list(value, 32, entry => {
    const raw = read(entry, ['capability', 'version', 'optional'])
    return {
      capability: text(raw.capability, /^[a-z][a-z0-9]*(?:\.[a-z0-9]+)+$/),
      ...(raw.version !== undefined && { version: text(raw.version, REQUIREMENT_VERSION) }),
      ...(raw.optional !== undefined && { optional: flag(raw.optional) }),
    }
  })

  const root = read(value, ['schema', 'preferences', 'skills', 'extensions'])
  const rawPreferences = read(root.preferences === undefined ? {} : root.preferences, ['appearance', 'navigation', 'tools'])
  const preferences: DisplayPreferences = {}
  if (rawPreferences.appearance !== undefined) {
    const raw = read(rawPreferences.appearance, ['layout', 'density', 'theme_id'])
    preferences.appearance = {
      ...(raw.layout !== undefined && { layout: choice(raw.layout, ['left', 'right', 'top', null] as const) }),
      ...(raw.density !== undefined && { density: choice(raw.density, ['comfortable', 'compact', null] as const) }),
      ...(raw.theme_id !== undefined && { theme_id: raw.theme_id === null ? null : text(raw.theme_id, ID) }),
    }
  }
  if (rawPreferences.navigation !== undefined) {
    const raw = read(rawPreferences.navigation, ['pins', 'collapsed'])
    preferences.navigation = {
      ...(raw.pins !== undefined && { pins: [...new Set(list(raw.pins, 8, pin => text(pin, ID)))] }),
      ...(raw.collapsed !== undefined && { collapsed: flag(raw.collapsed) }),
    }
  }
  if (rawPreferences.tools !== undefined) {
    const raw = read(rawPreferences.tools, ['show_hidden', 'grouped', 'page_size'])
    preferences.tools = {
      ...(raw.show_hidden !== undefined && { show_hidden: flag(raw.show_hidden) }),
      ...(raw.grouped !== undefined && { grouped: flag(raw.grouped) }),
      ...(raw.page_size !== undefined && { page_size: choice(raw.page_size, TOOL_PAGE_SIZES) }),
    }
  }
  const skills = unique(list(root.skills === undefined ? [] : root.skills, 256, (entry): SkillReference => {
    const raw = read(entry, ['id', 'version', 'digest', 'content_digest', 'requires', 'optional', 'bundle'])
    if (raw.bundle !== undefined && (raw.digest === undefined || raw.version === undefined)) invalid()
    const requires = raw.requires === undefined ? undefined : readRequirements(raw.requires)
    const optional = raw.optional === undefined ? undefined : readRequirements(raw.optional)
    if ((requires?.length ?? 0) + (optional?.length ?? 0) > 32) invalid()
    return {
      id: text(raw.id, ID),
      ...(raw.version !== undefined && { version: text(raw.version, SKILL_VERSION) }),
      ...(raw.digest !== undefined && { digest: text(raw.digest, DIGEST) }),
      ...(raw.content_digest !== undefined && { content_digest: text(raw.content_digest, CONTENT_DIGEST) }),
      ...(requires !== undefined && { requires }),
      ...(optional !== undefined && { optional }),
      ...(raw.bundle !== undefined && { bundle: record(raw.bundle) }),
    }
  }))
  const extensions = unique(list(root.extensions === undefined ? [] : root.extensions, 32, (entry): ExtensionReference => {
    const raw = read(entry, ['id', 'version', 'digest', 'enabled'])
    return { id: text(raw.id, ID), version: text(raw.version, VERSION), digest: text(raw.digest, DIGEST), enabled: flag(raw.enabled) }
  }))
  return { document: { schema: WORKBENCH_MIGRATION_SCHEMA, preferences, skills, extensions }, ignored, legacy: false }
}

export function makeMigrationDocument(preferences: unknown, skills: unknown[], extensions: unknown[]): MigrationDocument {
  return readDocument({ preferences, skills, extensions }).document
}

export function prepareDisplayExport(requested: DisplayPreferences) {
  const appearance = { ...requested.appearance }
  const navigation = { ...requested.navigation }
  let skipped = 0
  const safeId = (id: string) => ID.test(id) && !CREDENTIAL.test(id)
  if (appearance.theme_id && !safeId(appearance.theme_id)) {
    delete appearance.theme_id
    skipped += 1
  }
  if (navigation.pins) {
    const pins = navigation.pins.filter(safeId)
    skipped += navigation.pins.length - pins.length
    navigation.pins = pins
  }
  return {
    preferences: makeMigrationDocument({ appearance, navigation, tools: requested.tools }, [], []).preferences,
    skipped,
  }
}

export function parseMigration(source: string): MigrationInput {
  if (new TextEncoder().encode(source).byteLength > MAX_MIGRATION_BYTES) {
    throw new Error('迁移文件超过 8 MB')
  }
  let value: Record<string, unknown>
  try {
    value = record(JSON.parse(source.replace(/^\uFEFF/, '')))
  } catch {
    throw new Error('无法读取迁移文件，请选择有效的 JSON 文件')
  }
  if (value.schema === WORKBENCH_MIGRATION_SCHEMA) return readDocument(value)
  if (value.schema === OLD_CONFIG || (value.schema === REPORT && value.ui_prefs !== undefined)) {
    const preferences = value.ui_prefs === undefined ? {} : record(value.ui_prefs)
    const showHidden = preferences.showHidden
    return {
      document: makeMigrationDocument(typeof showHidden === 'boolean' ? { tools: { show_hidden: showHidden } } : {}, [], []),
      legacy: true,
      ignored: Boolean(value.settings || value.report || value.tools || Object.keys(preferences).some(key => key !== 'showHidden')
        || (showHidden !== undefined && typeof showHidden !== 'boolean')),
    }
  }
  throw new Error('不支持此迁移格式或版本')
}

export type RestoreTargets = { themes: string[]; panels: string[]; pins: string[] }
type SkippedDisplay = { kind: 'theme' | 'pin' | 'pin_limit'; id: string }

export function planPreferenceRestore(requested: DisplayPreferences, target: RestoreTargets) {
  const { appearance, navigation, tools } = requested
  const preferences: DisplayPreferences = {}
  const skipped: SkippedDisplay[] = []

  if (appearance) {
    const { theme_id, ...values } = appearance
    if (theme_id && !target.themes.includes(theme_id)) skipped.push({ kind: 'theme', id: theme_id })
    else if (theme_id !== undefined) Object.assign(values, { theme_id })
    if (Object.keys(values).length) preferences.appearance = values
  }

  if (navigation) {
    const existing = new Set(target.pins)
    const pins: string[] = []
    for (const id of navigation.pins ?? []) {
      if (existing.has(id)) continue
      if (!target.panels.includes(id)) skipped.push({ kind: 'pin', id })
      else if (existing.size >= 8) skipped.push({ kind: 'pin_limit', id })
      else {
        pins.push(id)
        existing.add(id)
      }
    }
    if (pins.length || navigation.collapsed !== undefined) {
      preferences.navigation = {
        ...(pins.length > 0 && { pins }),
        ...(navigation.collapsed !== undefined && { collapsed: navigation.collapsed }),
      }
    }
  }
  if (tools && Object.keys(tools).length) preferences.tools = tools
  return { preferences, skipped }
}

export function compareExtension(reference: ExtensionReference, installed?: ExtensionReference): 'missing' | 'different' | 'state_difference' | 'matches' {
  if (!installed) return 'missing'
  if (reference.version !== installed.version || reference.digest !== installed.digest) return 'different'
  return reference.enabled === installed.enabled ? 'matches' : 'state_difference'
}

export function compareSkillReference(reference: SkillReference, installed?: SkillReference): 'missing' | 'different' | 'matches' | 'recorded' {
  if (!installed) return 'missing'
  if (reference.version && installed.version && reference.version !== installed.version) return 'different'
  if (reference.content_digest && installed.content_digest) {
    return reference.content_digest === installed.content_digest ? 'matches' : 'different'
  }
  if (reference.digest && installed.digest) return reference.digest === installed.digest ? 'matches' : 'different'
  return 'recorded'
}
