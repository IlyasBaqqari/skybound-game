// The full check always runs the whole inventory. These extra checks join it only
// when a change could affect them.
export const extra = [
  ['docs', 'node tests/verify/docs.mjs', /\.md$/],
  ['install', 'npm ci --no-audit --no-fund', /^(tests\/|package(-lock)?\.json$)/],
  [
    'tooling',
    'node --test tests/verify/verify.test.mjs',
    /^tests\/(verify\/|(limit|suite|suites)\.mjs$)/,
  ],
].map(([id, command, when]) => ({ id, command, when, groups: ['infrastructure'] }))

export function extras(paths) {
  return extra.filter(({ when }) => paths.some((path) => when.test(path)))
}
