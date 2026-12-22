import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  statSync,
  lstatSync,
  readlinkSync,
  mkdirSync,
  copyFileSync,
  renameSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { arch, cpus, hostname, platform, release, totalmem } from 'node:os'
import { changes } from './inventory.mjs'

export const root = 'test-artifacts/verify'
export const sha = (data) => createHash('sha256').update(data).digest('hex')
export const digest = (value) => sha(JSON.stringify(value))
export const read = (file) => JSON.parse(readFileSync(file, 'utf8'))
export function save(file, value) {
  writeFileSync(file + '.tmp', JSON.stringify(value, null, 2) + '\n')
  renameSync(file + '.tmp', file)
}
const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
// The version others already have. Falls back to main for a branch not yet pushed.
export function pushed() {
  let upstream = 'origin/main'
  try {
    const args = ['rev-parse', '--abbrev-ref', '@{upstream}']
    upstream = execFileSync('git', args, { encoding: 'utf8', stdio: 'pipe' }).trim()
  } catch {
    /* No upstream yet. */
  }
  return git('merge-base', 'HEAD', upstream).trim()
}
export function tree(dir, prefix = '') {
  const files = {}
  for (const name of readdirSync(dir).sort()) {
    if (dir === 'node_modules' && ['.vite', '.vite-temp', '.cache'].includes(name)) continue
    const path = join(dir, name)
    const stat = lstatSync(path)
    if (stat.isDirectory()) Object.assign(files, tree(path, prefix + name + '/'))
    else if (stat.isSymbolicLink()) files[prefix + name] = 'link ' + readlinkSync(path)
    else files[prefix + name] = sha(readFileSync(path))
  }
  return files
}

function blobs(data) {
  return Object.fromEntries(
    data
      .split('\0')
      .filter(Boolean)
      .map((item) => {
        const at = item.indexOf('\t')
        return [item.slice(at + 1), item.slice(0, at)]
      }),
  )
}

// Include actual bytes even when Git's index is stale, plus index and commit identities
// for partially staged changes, deleted files and both names in a rename.
export function inputs() {
  const revision = git('rev-parse', 'HEAD').trim()
  const index = blobs(git('ls-files', '--stage', '-z'))
  const committed = blobs(git('ls-tree', '-rz', 'HEAD'))
  const paths = new Set([
    ...Object.keys(index),
    ...git('ls-files', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean),
  ])
  // Include ignored runtime inputs too, even after a change to ignore rules.
  for (const path of git(
    'ls-files',
    '--others',
    '-z',
    '--',
    'src',
    'styles',
    'assets',
    'tests',
    'public',
    '.env*',
  ).split('\0')) {
    if (path && !path.endsWith('/.DS_Store')) paths.add(path)
  }
  const files = Object.create(null)
  for (const path of [...paths].sort()) {
    if (!existsSync(path)) continue
    if (!lstatSync(path).isFile()) throw Error('Unsupported input ' + path)
    files[path] = sha(readFileSync(path))
  }
  return { revision, files, index, committed }
}

export function affected(before, after) {
  return [
    ...new Set(['files', 'index', 'committed'].flatMap((key) => changes(before[key], after[key]))),
  ].sort()
}

// Only pass through settings the child tools need. Hash values, never store the environment.
export function environment() {
  const env = {}
  for (const key of [
    'PATH',
    'HOME',
    'USER',
    'TMPDIR',
    'TMP',
    'TEMP',
    'SystemRoot',
    'LANG',
    'LC_ALL',
    'TZ',
    'SKYBOUND_CHROMIUM',
    'SKYBOUND_PORT',
    'SKYBOUND_IN_PROCESS_GPU',
  ])
    if (process.env[key]) env[key] = process.env[key]
  return env
}
export function machine() {
  const browser =
    process.env.SKYBOUND_CHROMIUM ||
    (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '.playwright')
  const binary = statSync(browser).isDirectory()
    ? digest(tree(browser))
    : sha(readFileSync(browser))
  return {
    node: process.version,
    platform: platform(),
    release: release(),
    arch: arch(),
    cpu: cpus()[0].model,
    cores: cpus().length,
    memory: totalmem(),
    host: sha(hostname()),
    binary,
    dependencies: digest(tree('node_modules')),
    environment: digest([
      environment(),
      Object.entries(process.env)
        .filter(([k]) => /^(VITE_|NODE_OPTIONS$|NODE_ENV$|PLAYWRIGHT_)/.test(k))
        .sort(),
    ]),
    settings: {
      viewport: [640, 400],
      scale: 1,
      warmup: 10,
      milliseconds: 3000,
      cycles: 2,
      inProcessGPU: process.env.SKYBOUND_IN_PROCESS_GPU === '1',
      renderer: 'Chromium headless with SwiftShader enabled',
    },
  }
}
export function freeze(dir, files) {
  for (const [path, hash] of Object.entries(files)) {
    if (
      !/^(src\/|assets\/|styles\/|tests\/helpers\/|index\.html$|package\.json$|vite\.config\.js$)/.test(
        path,
      )
    )
      continue
    const dest = join(dir, path)
    mkdirSync(dirname(dest), { recursive: true })
    copyFileSync(path, dest)
    if (sha(readFileSync(dest)) !== hash) throw Error(path + ' changed during capture')
  }
}

// A Git base is independent of a browser capture. Read blobs in one batch so
// committed, partially staged and untracked edits have the same representation.
export function revisionInputs(base, destination) {
  const revision = git('rev-parse', '--verify', '--end-of-options', base + '^{commit}').trim()
  const committed = blobs(git('ls-tree', '-rz', revision))
  const index = {},
    files = {}
  const entries = Object.entries(committed)
  const data = execFileSync('git', ['cat-file', '--batch'], {
    input: entries.map(([, v]) => v.split(' ')[2] + '\n').join(''),
    maxBuffer: 128 * 1024 * 1024,
  })
  let offset = 0
  for (const [path, entry] of entries) {
    const [mode, type, hash] = entry.split(' ')
    if (type !== 'blob' || !/^100(644|755)$/.test(mode))
      throw Error('Unsupported Git input ' + path)
    const end = data.indexOf(10, offset)
    const size = Number(data.toString('ascii', offset, end).split(' ')[2])
    if (!Number.isSafeInteger(size)) throw Error('Unreadable Git input ' + path)
    const bytes = data.subarray(end + 1, end + 1 + size)
    offset = end + 2 + size
    index[path] = mode + ' ' + hash + ' 0'
    files[path] = sha(bytes)
    if (destination) {
      const file = join(destination, path)
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, bytes, { flag: 'wx' })
    }
  }
  return { revision, files, index, committed }
}
