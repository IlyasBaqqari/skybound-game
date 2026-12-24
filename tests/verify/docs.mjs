import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { read } from './state.mjs'

const scripts = read('package.json').scripts
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' })
// Finished plans are frozen history. Their links may point at files that have since moved.
const finished = git('ls-files', '-z', '--', 'documentation/plans/*/PLAN.md')
  .split('\0')
  .filter((path) => path && existsSync(path))
  .filter((path) => /^---\n(?:(?!---).*\n)*status: completed\n/.test(readFileSync(path, 'utf8')))
  .map((path) => dirname(path) + '/')
const live = (path) => path && !finished.some((dir) => path.startsWith(dir))
const files = new Set(
  git('ls-files', '--cached', '--others', '--exclude-standard', '-z', '--', '*.md')
    .split('\0')
    .filter(live),
)
const anchors = new Map()
const problems = []
for (const file of files) {
  if (!existsSync(file)) continue
  const text = readFileSync(file, 'utf8')
  for (const [, link] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^(?:[a-z]+:|\/\/)/i.test(link)) continue
    const [name, anchor] = decodeURIComponent(link).split('#')
    const target = name ? resolve(dirname(file), name) : resolve(file)
    if (!existsSync(target)) {
      problems.push(file + ' missing ' + link)
      continue
    }
    if (!anchor || !target.endsWith('.md')) continue
    if (!anchors.has(target)) {
      const ids = new Set()
      for (const [, heading] of readFileSync(target, 'utf8').matchAll(/^#{1,6}\s+(.+)$/gm)) {
        const slug = heading
          .trim()
          .toLowerCase()
          .replace(/[^\p{L}\p{N}_ -]/gu, '')
          .replaceAll(' ', '-')
        let id = slug
        for (let n = 1; ids.has(id); n++) id = slug + '-' + n
        ids.add(id)
      }
      anchors.set(target, ids)
    }
    if (!anchors.get(target).has(anchor)) problems.push(file + ' unknown anchor ' + link)
  }
}
// Check new prose only for literal commands and paths. Logs may describe retired files.
const base = process.env.SKYBOUND_DOC_BASE || 'HEAD'
const diff = git('diff', '--no-color', '--no-ext-diff', '-U0', base, '--', '*.md')
const added = diff
  .split('\n')
  .filter((line) => /^\+(?!\+\+)/.test(line))
  .map((line) => line.slice(1))
for (const file of git('ls-files', '--others', '--exclude-standard', '-z', '--', '*.md')
  .split('\0')
  .filter(Boolean))
  added.push(...readFileSync(file, 'utf8').split('\n'))
for (const line of added) {
  if (/[ \t]$/.test(line)) problems.push('Trailing whitespace ' + line.slice(0, 60))
  for (const [, cmd] of line.matchAll(/\bnpm run (?:--silent )?([\w:-]+)/g))
    if (!Object.hasOwn(scripts, cmd)) problems.push('Unknown npm script ' + cmd)
  for (const [, path] of line.matchAll(
    /`(?:node )?((?:src|tests|styles|assets|documentation|dist)\/[\w./-]+\.[\w]+)(?= |`)/g,
  ))
    if (!existsSync(path)) problems.push('Missing path ' + path)
}
if (problems.length) throw Error(problems.join(', '))
console.log(files.size + ' Markdown files checked')
