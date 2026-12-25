import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const root = 'test-artifacts/verify'
export const read = (file) => JSON.parse(readFileSync(file, 'utf8'))
export const save = (file, value) => writeFileSync(file, JSON.stringify(value, null, 2) + '\n')
const sha = (data) => createHash('sha256').update(data).digest('hex')
export const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 128 * 1024 * 1024 })

// Where this work left the published main branch. Use main even on a pushed
// branch, whose own upstream would compare the code with itself.
export const published = () => git('merge-base', 'HEAD', 'origin/main').trim()

// Every file that can affect a run: tracked, new, and ignored ones the game or tests could load.
export function files() {
  const list = [
    git('ls-files', '-coz', '--exclude-standard'),
    git('ls-files', '-oz', '--', 'src', 'styles', 'assets', 'tests', 'public', '.env*'),
    'node_modules/.package-lock.json',
  ].flatMap((text) => text.split('\0'))
  return [...new Set(list)]
    .filter((path) => path && !path.endsWith('.DS_Store'))
    .filter((path) => statSync(path, { throwIfNoEntry: false })?.isFile())
    .sort()
}
// The commit, plus a hash of each file as it is on disk.
export function inputs() {
  const hashes = Object.fromEntries(files().map((path) => [path, sha(readFileSync(path))]))
  return { commit: git('rev-parse', 'HEAD').trim(), files: hashes }
}
export const changed = (before, after) =>
  [...new Set([...Object.keys(before.files), ...Object.keys(after.files)])].filter(
    (path) => before.files[path] !== after.files[path],
  )

// Another version of the game with the current tests, so both versions run the same probes.
export function checkout(commit, dir) {
  mkdirSync(dir, { recursive: true })
  const tar = join(dir, 'source.tar')
  git('archive', '--output', tar, commit)
  execFileSync('tar', ['-xf', tar, '-C', dir])
  rmSync(tar)
  rmSync(join(dir, 'tests'), { recursive: true, force: true })
  cpSync('tests', join(dir, 'tests'), { recursive: true })
}
