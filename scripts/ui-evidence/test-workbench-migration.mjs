import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  compareExtension,
  compareSkillReference,
  makeMigrationDocument,
  parseMigration,
  planPreferenceRestore,
  prepareDisplayExport,
  WORKBENCH_MIGRATION_SCHEMA,
} from '../../apps/desktop/ui/src/workbench/migration.ts'

const digest = 'a'.repeat(64)
const extension = { id: 'toolhub.example.media', version: '1.2.3', digest, enabled: true }
const skill = { id: 'library.media-compress', version: '1.2.3', requires: [{ capability: 'media.video.compress' }] }

test('export includes only portable display data and reference fields', () => {
  const document = makeMigrationDocument({
    appearance: { layout: 'top', density: 'compact', theme_id: 'toolhub.example.theme', path: 'C:/private' },
    navigation: { pins: ['toolhub.example.media.preview'], collapsed: true, last: { extensions: 'local' } },
    tools: { show_hidden: true, grouped: false, page_size: 12, api_key: 'fixture-token' },
    settings: { auto_approve_execution: true, scan_roots: ['C:/private'] },
  }, [{ ...skill, source_path: 'C:/private' }], [{ ...extension, package: { script: 'should never serialize' } }])
  assert.deepEqual(document, {
    schema: WORKBENCH_MIGRATION_SCHEMA,
    preferences: {
      appearance: { layout: 'top', density: 'compact', theme_id: 'toolhub.example.theme' },
      navigation: { pins: ['toolhub.example.media.preview'], collapsed: true },
      tools: { show_hidden: true, grouped: false, page_size: 12 },
    },
    skills: [skill],
    extensions: [extension],
  })
  assert.deepEqual(parseMigration(JSON.stringify(document)).document, document)
})

test('old configuration cannot transfer approval, scan roots, startup scan or tool reports', () => {
  const result = parseMigration(JSON.stringify({
    schema: 'toolhub.config/v1',
    ui_prefs: { showHidden: true, autoScan: true, unknownPerm: 'allow', execPolicy: 'sandbox' },
    settings: { auto_approve_execution: true, scan_roots: ['C:/private'] },
    report: { tools: [{ path: 'C:/private' }] },
  }))
  assert.equal(result.legacy, true)
  assert.equal(result.ignored, true)
  assert.deepEqual(result.document.preferences, { tools: { show_hidden: true } })
  assert.deepEqual(result.document.skills, [])
  assert.deepEqual(result.document.extensions, [])
})

test('new-format files also ignore unrecognized privileged fields', () => {
  const result = parseMigration(JSON.stringify({
    schema: WORKBENCH_MIGRATION_SCHEMA,
    preferences: { tools: { show_hidden: false, auto_approve_execution: true }, policy: { action: 'allow' } },
    settings: { unknownPerm: 'allow' },
    skills: [],
    extensions: [{ ...extension, instructions: 'never apply this', path: 'D:/private' }],
  }))
  assert.equal(result.ignored, true)
  assert.deepEqual(result.document.preferences, { tools: { show_hidden: false } })
  assert.deepEqual(result.document.extensions, [extension])
})

test('invalid formats, unsafe IDs, conflicting rows and invalid display values are rejected', () => {
  for (const raw of [
    '[',
    JSON.stringify({ schema: 'toolhub.workbench-migration/v5' }),
    JSON.stringify({ schema: 'toolhub.report/v1', tools: [] }),
    JSON.stringify({ schema: WORKBENCH_MIGRATION_SCHEMA, skills: [skill, skill] }),
    JSON.stringify({ schema: WORKBENCH_MIGRATION_SCHEMA, skills: null }),
    JSON.stringify({ schema: WORKBENCH_MIGRATION_SCHEMA, skills: [{ id: 'ghp_samplevalueintendedonlyforatest123' }] }),
    JSON.stringify({ schema: WORKBENCH_MIGRATION_SCHEMA, skills: [{ ...skill, id: 'D:/secret' }] }),
    JSON.stringify({ schema: WORKBENCH_MIGRATION_SCHEMA, skills: [{ ...skill, bundle: {} }] }),
    JSON.stringify({ schema: WORKBENCH_MIGRATION_SCHEMA, preferences: { tools: { page_size: 9999 } } }),
  ]) {
    assert.throws(() => parseMigration(raw))
  }
})

test('restoring preferences preserves local pins and skips unavailable themes and pages', () => {
  const plan = planPreferenceRestore(
    {
      appearance: { theme_id: 'missing.theme', layout: 'right' },
      navigation: { pins: ['available.panel', 'missing.panel'], collapsed: false },
      tools: { show_hidden: false },
    },
    { themes: ['existing.theme'], panels: ['available.panel'], pins: ['already.pinned'] },
  )
  assert.deepEqual(plan.preferences, {
    appearance: { layout: 'right' },
    navigation: { pins: ['available.panel'], collapsed: false },
    tools: { show_hidden: false },
  })
  assert.deepEqual(plan.skipped, [{ kind: 'theme', id: 'missing.theme' }, { kind: 'pin', id: 'missing.panel' }])
})

test('rechecking preview selection never adds a pin previously skipped or a former local pin', () => {
  const preview = planPreferenceRestore(
    { navigation: { pins: ['present.panel', 'missing.panel'] } },
    { themes: [], panels: ['present.panel'], pins: ['local.panel'] },
  )
  const restore = planPreferenceRestore(
    preview.preferences,
    { themes: [], panels: ['present.panel', 'missing.panel', 'local.panel'], pins: [] },
  )
  assert.deepEqual(restore.preferences.navigation?.pins, ['present.panel'])
})

test('one unsupported display ID does not block the other export preferences', () => {
  const display = prepareDisplayExport({
    appearance: { theme_id: 'custom/theme:dark', density: 'compact' },
    navigation: { pins: ['custom/panel:one', 'known.panel'] },
    tools: { show_hidden: true },
  })
  assert.equal(display.skipped, 2)
  assert.deepEqual(display.preferences, {
    appearance: { density: 'compact' },
    navigation: { pins: ['known.panel'] },
    tools: { show_hidden: true },
  })
})

test('known v-prefixed versions and version requirements survive migration', () => {
  const source = { ...skill, version: 'v1.2.3', requires: [{ capability: 'media.video.compress', version: '>= v1.2.3-beta.1' }] }
  const installed = { ...extension, version: 'v1.2.3' }
  const document = makeMigrationDocument({}, [source], [installed])
  assert.deepEqual(document.skills, [source])
  assert.deepEqual(document.extensions, [installed])
})

test('metadata-only Skill records detect changed registered content', () => {
  const reference = { ...skill, content_digest: 'v2:' + digest }
  const existing = { id: skill.id, content_digest: 'v2:' + 'b'.repeat(64) }
  assert.deepEqual(makeMigrationDocument({}, [reference], []).skills, [reference])
  assert.equal(compareSkillReference(reference, existing), 'different')
  assert.equal(compareSkillReference(reference, { ...existing, content_digest: 'v2:' + digest }), 'matches')
})

test('extension comparison uses both version and digest and preserves enablement differences as a report item', () => {
  assert.equal(compareExtension(extension, undefined), 'missing')
  assert.equal(compareExtension(extension, { ...extension, digest: 'b'.repeat(64) }), 'different')
  assert.equal(compareExtension(extension, { ...extension, enabled: false }), 'state_difference')
  assert.equal(compareExtension(extension, extension), 'matches')
  assert.equal(compareSkillReference(skill, { id: skill.id }), 'recorded')
  assert.equal(compareSkillReference({ ...skill, digest }, { ...skill, digest: 'b'.repeat(64) }), 'different')
})
