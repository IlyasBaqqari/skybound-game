// Gets a song ready for the game when it's added in Studio, the way `music.py` does: as loud as
// the other tracks, without silence at its ends, and joined up where it loops.
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const rate = 48000,
  // How loud every track is made, in LUFS.
  loudness = -22,
  // The click that `src/effects/sound.js` looks for, and the quiet around it, in samples.
  mark = 4800,
  lead = 7200,
  click = 24,
  // A loop carries on past its ends for this long, so they join up after encoding.
  wrap = 4800,
  // Ends further apart than this would click, so the last moment fades out.
  jump = 0.02,
  fade = 288,
  longest = 600

function ffmpeg(...options) {
  return new Promise((resolve, reject) => {
    const settings = { encoding: 'buffer', maxBuffer: 2 ** 30 }
    execFile('ffmpeg', ['-hide_banner', '-nostats', ...options], settings, (error, out, notes) => {
      if (error?.code === 'ENOENT')
        return reject(Error('Adding music needs ffmpeg. Install it with “brew install ffmpeg”'))
      if (error) return reject(Error('This file can’t be read as music', { cause: error }))
      resolve({ out, notes: notes.toString() })
    })
  })
}

// Gives back the MP3, and the list that says where the music is in it.
export async function prepareTrack(file) {
  const folder = await mkdtemp(join(tmpdir(), 'skybound-track-')),
    [from, raw, to] = ['song', 'song.f32', 'song.mp3'].map((name) => join(folder, name))
  try {
    await writeFile(from, file)
    const { notes } = await ffmpeg(
        '-i',
        from,
        '-map',
        '0:a:0',
        '-af',
        'ebur128',
        '-f',
        'null',
        '-',
      ),
      heard = Number(
        notes
          .match(/I:\s+(-?[\d.]+) LUFS/g)
          ?.at(-1)
          .match(/-?[\d.]+/)[0],
      ),
      [, h, m, s] = notes.match(/Duration: (\d+):(\d+):([\d.]+)/) ?? []
    if (+h * 3600 + +m * 60 + +s > longest) throw Error('Choose a song under 10 minutes')
    // Silence is measured at -70.
    if (!(heard > -69)) throw Error('This song is silent')
    const sound = ['-f', 'f32le', '-ac', '2', '-ar', String(rate)],
      { out } = await ffmpeg('-i', from, '-map', '0:a:0', ...sound, '-'),
      all = new Float32Array(out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength))
    let first = 0,
      end = all.length / 2
    const quiet = (i) => Math.abs(all[i * 2]) < 0.0001 && Math.abs(all[i * 2 + 1]) < 0.0001
    while (first < end && quiet(first)) first++
    while (end > first && quiet(end - 1)) end--
    const size = end - first,
      song = all.subarray(first * 2, end * 2),
      gain = 10 ** ((loudness - heard) / 20)
    if (size < rate) throw Error('Choose a song over a second long')
    for (let i = 0; i < song.length; i++) song[i] = Math.max(-1, Math.min(1, song[i] * gain))
    const apart = [0, 1].map((c) => Math.abs(song[c] - song[(size - 1) * 2 + c]))
    if (Math.max(...apart) > jump)
      for (let i = 0; i < fade; i++) {
        const level = 0.5 + 0.5 * Math.cos((Math.PI * i) / (fade - 1))
        for (const c of [0, 1]) song[(size - fade + i) * 2 + c] *= level
      }
    const whole = new Float32Array((lead + wrap + size + wrap) * 2 + lead)
    whole.fill(0.7, mark * 2, (mark + click) * 2)
    whole.set(song.subarray((size - wrap) * 2), lead * 2)
    whole.set(song, (lead + wrap) * 2)
    whole.set(song.subarray(0, wrap * 2), (lead + wrap + size) * 2)
    await writeFile(raw, new Uint8Array(whole.buffer))
    const mp3 = ['-c:a', 'libmp3lame', '-b:a', '192k', '-map_metadata', '-1']
    await ffmpeg('-y', ...sound, '-i', raw, ...mp3, to)
    const seconds = (n) => +(n / rate).toFixed(5)
    return {
      mp3: await readFile(to),
      list: {
        marker: [[seconds(mark), seconds(click)]],
        track: [[seconds(lead + wrap), seconds(size)]],
      },
    }
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}
