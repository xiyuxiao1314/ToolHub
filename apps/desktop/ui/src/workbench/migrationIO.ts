import { invoke } from '@tauri-apps/api/core'
import { rpc, type Installed } from './host'
import {
  compareExtension, compareSkillReference, makeMigrationDocument,
  type ExtensionReference, type MigrationDocument, type RestoreTargets, type SkillReference,
} from './migration'

type RegistrySkill = {
  id: string
  version?: string
  content_digest?: string
  manifest?: { requires?: unknown; optional?: unknown; portability?: { scope?: string } }
  compatibility?: { reusable?: boolean; status?: string }
}
type CatalogEntry = { digest: string; bundle: Record<string, unknown> & { manifest?: { id?: string } } }
type BundleCheck = {
  id: string
  version: string
  digest: string
  bundle: Record<string, unknown>
  status: 'ready' | 'conflict' | 'already_added' | 'unsupported'
  missing: string[]
}
type ExportSkill = { reference: SkillReference; body?: BundleCheck }
export type RestoredSkillStatus = BundleCheck['status'] | 'added'
type SkillPreviewStatus = BundleCheck['status'] | ReturnType<typeof compareSkillReference> | 'extension_owned'
type SkillPreview = { reference: SkillReference; status: SkillPreviewStatus; missing: string[] }

export function extensionReferences(installed: Installed[]): ExtensionReference[] {
  return installed.map(({ package: item, digest, enabled }) => ({ id: item.id, version: item.version, digest, enabled }))
}

export function exportExtensions(installed: Installed[]) {
  const extensions: ExtensionReference[] = []
  let skippedExtensions = 0
  for (const reference of extensionReferences(installed)) {
    try {
      extensions.push(makeMigrationDocument({}, [], [reference]).extensions[0])
    } catch {
      skippedExtensions += 1
    }
  }
  return { extensions, skippedExtensions }
}

export function restoreTargets(installed: Installed[], pins: string[]): RestoreTargets {
  const enabled = installed.filter(row => row.enabled).map(row => row.package)
  return {
    themes: enabled.filter(item => item.theme).map(item => item.id),
    panels: enabled.flatMap(item => [
      ...(item.cli ? [item.cli.id] : []),
      ...(item.views ?? []).map(view => view.id),
    ]),
    pins,
  }
}

export function checkedBundle(reference: SkillReference, restore: true): Promise<{ status: RestoredSkillStatus }>
export function checkedBundle(reference: SkillReference, restore: false): Promise<BundleCheck>
export function checkedBundle(reference: SkillReference, restore: boolean) {
  if (!reference.bundle || !reference.digest || !reference.version) {
    throw new Error('Skill 正文缺少版本或内容摘要')
  }
  const manifest = reference.bundle.manifest as { id?: unknown } | undefined
  if (manifest?.id !== reference.id || reference.bundle.version !== reference.version) {
    throw new Error('Skill 正文与迁移清单中的 ID 或版本不一致')
  }
  return invoke('migration_skill_bundle', {
    bundle: reference.bundle, expectedDigest: reference.digest, restore,
  })
}

function portableReference(row: RegistrySkill): SkillReference | undefined {
  const manifest = row.manifest
  if (!row.compatibility?.reusable &&
      !(row.compatibility?.status === 'unsupported_platform' && manifest?.portability?.scope === 'portable')) {
    return undefined
  }
  let reference = makeMigrationDocument({}, [{ id: row.id }], []).skills[0]
  const metadata = { version: row.version, content_digest: row.content_digest, requires: manifest?.requires, optional: manifest?.optional }
  for (const [key, value] of Object.entries(metadata)) {
    if (value === undefined) continue
    try {
      reference = makeMigrationDocument({}, [{ ...reference, [key]: value }], []).skills[0]
    } catch {
      // Leave out metadata that the migration format cannot represent safely.
    }
  }
  return reference
}

export async function loadExportSkills() {
  const [rows, catalog] = await Promise.all([
    rpc('skill.list') as Promise<RegistrySkill[]>,
    invoke<{ entries: CatalogEntry[]; warnings: string[] }>('market_list').catch(() => null),
  ])
  const skills: ExportSkill[] = []
  let skipped = 0
  const seen = new Set<string>()
  for (const row of rows) {
    let reference: SkillReference | undefined
    try {
      reference = portableReference(row)
    } catch {
      skipped += 1
      continue
    }
    if (!reference || seen.has(reference.id)) continue
    if (skills.length >= 256) {
      skipped += 1
      continue
    }
    seen.add(reference.id)
    let body: BundleCheck | undefined
    for (const entry of catalog?.entries ?? []) {
      if (entry.bundle.manifest?.id !== reference.id || typeof entry.bundle.version !== 'string') continue
      try {
        const candidate: BundleCheck = await checkedBundle({ ...reference, digest: entry.digest, version: entry.bundle.version, bundle: entry.bundle }, false)
        if (candidate.status === 'already_added') {
          reference = makeMigrationDocument({}, [{ ...reference, version: candidate.version, digest: candidate.digest }], []).skills[0]
          body = candidate
          break
        }
      } catch {
        // The reference can be exported when the library content cannot be included.
      }
    }
    skills.push({ reference, body })
  }
  return { skills, skipped, incompleteCatalog: !catalog || catalog.warnings.length > 0 }
}

export async function previewLibrary(document: MigrationDocument, installed: Installed[]) {
  const local = document.skills.length ? await rpc('skill.list') as RegistrySkill[] : []
  const skillsById = new Map(local.map(row => [row.id, row]))
  const extensionsById = new Map(extensionReferences(installed).map(row => [row.id, row]))
  const extensionSkillIds = new Set(installed.flatMap(row => (row.package.skills ?? []).map(skill => skill.manifest?.id)))
  const skills: SkillPreview[] = []
  for (const reference of document.skills) {
    const target = skillsById.get(reference.id)
    if (!reference.bundle) {
      const status = !target && extensionSkillIds.has(reference.id) ? 'extension_owned' : compareSkillReference(reference, target)
      skills.push({ reference, status, missing: [] as string[] })
      continue
    }
    const check = await checkedBundle(reference, false).catch(error => {
      throw new Error(reference.id + ' · ' + (error instanceof Error ? error.message : String(error)))
    })
    const status = extensionSkillIds.has(reference.id) && check.status === 'ready' ? 'extension_owned' : check.status
    skills.push({ reference: { ...reference, bundle: check.bundle }, status, missing: check.missing })
  }
  return {
    skills,
    extensions: document.extensions.map(reference => ({
      reference,
      target: extensionsById.get(reference.id),
      status: compareExtension(reference, extensionsById.get(reference.id)),
    })),
  }
}
