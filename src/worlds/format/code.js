// The code under each world that has some, by name. The registry fills this in.
export const codes = new Map()

export function codeOf({ name, code }) {
  if (!code) return null
  if (!codes.has(code)) throw Error(name + ' needs src/worlds/code/' + code + '.js')
  return codes.get(code)
}
