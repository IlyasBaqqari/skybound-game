// Songs added in Studio become the game's own tracks, ready for any world or level.
import assert from 'node:assert/strict'
import { openStudio } from './helpers/studio.mjs'
import { prepareTrack } from '../tools/sounds/track.js'

// A tone with silence around it, as a WAV.
function tone(seconds, gap = 0, loud = 0.5) {
  const rate = 44100,
    size = Math.round((seconds + gap * 2) * rate),
    wav = Buffer.alloc(44 + size * 2)
  wav.write('RIFF')
  wav.writeUInt32LE(wav.length - 8, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(rate, 24)
  wav.writeUInt32LE(rate * 2, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(size * 2, 40)
  for (let i = 0; i < size; i++) {
    const t = i / rate - gap
    if (t >= 0 && t < seconds)
      wav.writeInt16LE(Math.round(Math.cos(t * 2 * Math.PI * 440) * loud * 32767), 44 + i * 2)
  }
  return wav
}
const wav = (name, buffer) => ({ name, mimeType: 'audio/wav', buffer })

const { list } = await prepareTrack(tone(4, 1))
assert.equal(list.track[0][0], 0.25)
assert.ok(Math.abs(list.track[0][1] - 4) < 0.01, 'silence kept: ' + list.track[0][1])
await assert.rejects(prepareTrack(tone(0.5)), /over a second|silent/)
await assert.rejects(prepareTrack(tone(3, 0, 0)), /silent/)
await assert.rejects(prepareTrack(Buffer.from('not a song')), /can’t be read/)

const studio = await openStudio(),
  { page, root, get, click, open, save, said, shot, errors } = studio
const rows = get('musicList').locator('.musicRow'),
  row = (id) => get('musicList').locator('[data-track="' + id + '"]'),
  told = (text) => get('musicState').filter({ hasText: text }).waitFor()
// The loudness and length that the page itself hears, once the song has been through the game's loader.
const hears = (id) =>
  page.evaluate(async (id) => {
    const { findTrack } = await import('/src/studio/music.js'),
      { buffer, from, length } = await findTrack(id),
      all = buffer.getChannelData(0),
      at = Math.round(from * buffer.sampleRate)
    let sum = 0
    for (let i = 0; i < buffer.sampleRate; i++) sum += all[at + i] ** 2
    return { length, loud: Math.sqrt(sum / buffer.sampleRate) }
  }, id)
try {
  await click('menuMusic')
  assert.equal(await rows.count(), 3)
  assert.ok(await row('highland-park').getByText('Delete').isDisabled())
  await get('musicFile').setInputFiles([
    wav('My_first song.wav', tone(3, 0.5)),
    wav('Quiet.wav', tone(3, 0, 0.02)),
  ])
  await told('Added to the game')
  assert.equal(await rows.count(), 5)
  const loud = await hears('my-first-song'),
    quiet = await hears('quiet')
  assert.ok(Math.abs(loud.length - 3) < 0.01, 'length ' + loud.length)
  assert.ok(Math.abs(loud.loud / quiet.loud - 1) < 0.1, 'loudness ' + loud.loud + ' ' + quiet.loud)
  await row('my-first-song').getByText('Play').click()
  await row('my-first-song').getByText('Stop').waitFor()
  await shot('music')
  await row('my-first-song').getByText('Stop').click()
  await row('my-first-song').locator('input').fill('Morning run')
  await row('my-first-song').locator('input').press('Tab')
  await told('Renamed')
  await row('quiet').getByText('Delete').click()
  await row('quiet').getByText('Delete for good').click()
  await told('Deleted Quiet')
  assert.equal(await rows.count(), 4)
  await get('musicFile').setInputFiles(wav('Broken.wav', Buffer.from('nothing')))
  await told('can’t be read')
  // The browser notes the refusal as well.
  assert.match(errors.pop(), /500/)
  assert.equal(await rows.count(), 4)
  // A bad file leaves the song as it was.
  const swap = async (id, file) => {
    const chooser = page.waitForEvent('filechooser')
    await row(id).getByText('Replace').click()
    await (await chooser).setFiles(file)
  }
  await swap('my-first-song', wav('Broken.wav', Buffer.from('nothing')))
  await told('Not replaced')
  assert.match(errors.pop(), /500/)
  assert.ok(Math.abs((await hears('my-first-song')).length - 3) < 0.01)
  await click('musicClose')

  // A level can have it, and then it can't be deleted.
  await open('Meadow Run')
  await click('worldTab')
  await click('audioTab')
  await get('song').selectOption({ label: 'Morning run' })
  assert.equal(await get('trackName').textContent(), 'Morning run')
  await page.waitForFunction(
    () => document.querySelector('#studio').shadowRoot.querySelector('#audioTime').value > 0.05,
  )
  await click('preview')
  const sent = page.waitForRequest('**/__studio/music')
  await save()
  assert.equal((await sent).postDataJSON().choice.track, 'my-first-song')

  // A song that's being tried out says it isn't in the game, and can be put there.
  assert.ok(await get('keepSong').isHidden())
  await get('track').setInputFiles(wav('Night walk.wav', tone(2)))
  await get('trackName').filter({ hasText: 'Night walk.wav' }).waitFor()
  await save()
  await said('apart from your own music')
  await shot('music-own')
  await click('keepSong')
  await said('Added to the game')
  assert.equal(await get('song').inputValue(), 'night-walk')
  assert.equal(await get('trackName').textContent(), 'Night walk')
  assert.ok(await get('keepSong').isHidden())
  await click('undo')
  assert.equal(await get('trackName').textContent(), 'Night walk.wav')
  await click('redo')
  assert.equal(await get('trackName').textContent(), 'Night walk')
  await save()
  await click('browse')
  await click('menuMusic')
  assert.match(await row('night-walk').locator('small').textContent(), /Meadow Run/)
  assert.ok(await row('night-walk').getByText('Delete').isDisabled())
  assert.ok(await row('my-first-song').getByText('Delete').isEnabled())
  await shot('music-used')

  // A new mix keeps the name and the level's choice, and is what plays there from then on.
  await swap('night-walk', wav('Night walk final v7.wav', tone(5)))
  await told('Replaced Night walk')
  assert.equal(await row('night-walk').locator('input').inputValue(), 'Night walk')
  assert.match(await row('night-walk').locator('small').textContent(), /Meadow Run/)
  assert.ok(Math.abs((await hears('night-walk')).length - 5) < 0.01)
  await click('musicClose')
  await click('closeBrowser')
  assert.equal(await get('song').inputValue(), 'night-walk')
  await click('preview')
  await get('elapsed').filter({ hasText: '/ 0:05' }).waitFor()
  await click('preview')
  assert.deepEqual(errors, [])
  console.log('Studio music passed')
} finally {
  await studio.close()
}
