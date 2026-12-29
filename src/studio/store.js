// What Studio keeps in this browser: drafts of the original worlds and levels, saved
// pieces, music, and what was open or pinned. Worlds made here are files instead.
const NAME = 'skybound-studio',
  // Raise this when older drafts can no longer be read. They are cleared, not converted.
  VERSION = 2

export async function openStore() {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open(NAME, VERSION)
    request.onupgradeneeded = () => {
      const { result } = request
      for (const old of [...result.objectStoreNames]) result.deleteObjectStore(old)
      result.createObjectStore('kept')
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(Error('Studio is open in another tab'))
  })
  // A newer Studio in another tab can then move on.
  db.onversionchange = () => db.close()
  const run = (mode, act) =>
    new Promise((resolve, reject) => {
      const work = db.transaction('kept', mode),
        request = act(work.objectStore('kept'))
      work.oncomplete = () => resolve(request.result)
      work.onabort = () => reject(work.error)
    })
  return {
    get: (key) => run('readonly', (kept) => kept.get(key)),
    set: (key, value) => run('readwrite', (kept) => kept.put(value, key)),
    remove: (key) => run('readwrite', (kept) => kept.delete(key)),
    keys: () => run('readonly', (kept) => kept.getAllKeys()),
  }
}
// Without storage Studio still works, and says so when something can't be kept.
export const noStore = {
  missing: true,
  get: async () => undefined,
  set: async () => {
    throw Error('Browser storage is unavailable')
  },
  remove: async () => {},
  keys: async () => [],
}
