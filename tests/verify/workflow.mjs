// Validate the local standalone job against its supported schema. Reject new
// YAML constructs and steps until their execution requirements are reviewed.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parsers } from 'prettier/plugins/yaml'

function decode(node) {
  assert(!node.tag && !node.anchor, 'Unsupported YAML tag or anchor')
  const items = node.children || []
  switch (node.type) {
    case 'document':
      return decode(items[1])
    case 'mapping': {
      const entries = items.map((item) => item.children.map(decode))
      assert.equal(
        new Set(entries.map(([key]) => key)).size,
        entries.length,
        'Duplicate workflow key',
      )
      return Object.fromEntries(entries)
    }
    case 'sequence':
      return items.map(decode)
    case 'plain':
    case 'quoteSingle':
    case 'quoteDouble':
      return node.value
    case 'mappingValue':
      if (!items.length) return null
    // fall through
    case 'root':
    case 'mappingKey':
    case 'sequenceItem':
    case 'documentBody':
      assert.equal(items.length, 1)
      return decode(items[0])
    default:
      throw Error('Unsupported workflow syntax ' + node.type)
  }
}
const workflow = decode(
  await parsers.yaml.parse(readFileSync('.github/workflows/standalone.yml', 'utf8')),
)
const job = workflow.jobs['first-run']
assert.match(job['runs-on'], /^ubuntu-(latest|\d+\.\d+)$/)
assert.match(job['timeout-minutes'], /^[1-9]\d*$/)
assert.deepEqual(workflow, {
  name: 'Standalone game',
  on: { push: null, pull_request: null },
  permissions: { contents: 'read' },
  jobs: {
    'first-run': {
      'runs-on': job['runs-on'],
      'timeout-minutes': job['timeout-minutes'],
      steps: [
        { uses: 'actions/checkout@v7', with: { 'persist-credentials': 'false' } },
        { uses: 'actions/setup-node@v7', with: { 'node-version': '26' } },
        { run: 'npm ci' },
        { run: 'npm run build' },
        {
          name: 'Install Chromium and Linux dependencies',
          run: 'npm run test:install -- --with-deps',
        },
        {
          name: 'Check WebGL 2 and first launch',
          env: { SKYBOUND_IN_PROCESS_GPU: '1' },
          run: 'node tests/bundle/first-run-bundle.mjs',
        },
      ],
    },
  },
})
console.log('Standalone workflow schema passed')
