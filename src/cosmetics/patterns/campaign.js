export const campaignPatterns = {
  0({ fill, line, ink, ice, color }) {
    fill(ink, 'M0 0H256V34L135 136H45L0 174Z')
    for (let j = 0; j < 3; j++)
      line(
        j === 1 ? ice : color,
        16,
        'M0 ' + (50 + j * 33) + 'L120 ' + (84 + j * 33) + 'L264 ' + (-35 + j * 33),
      )
  },
  1({ fill, line, disc, ink, ice, color }) {
    fill(ink, 'M0 0L84 64H256V150H78L0 192Z')
    for (let i = 0; i < 3; i++) {
      const y = 79 + i * 26
      line(i === 1 ? ice : color, 5, 'M0 103L58 ' + y + 'H199L227 ' + (y - 27) + 'H256')
      disc(color, 146 + i * 19, y, 8)
      disc(ink, 146 + i * 19, y, 4)
    }
  },
  2({ ctx, fill, ink, ice, color }) {
    fill(ink, 'M0 0H256Q157 205 0 192Z')
    for (let i = 0; i < 6; i++) {
      ctx.save()
      ctx.translate(38 * i, 25)
      fill(i % 2 ? ice : color, 'M-37 142Q-11 31 49 -15Q43 64 -37 142')
      ctx.restore()
    }
  },
  3({ fill, ink, ice, color }) {
    fill(ink, 'M0 0H256L173 128L198 90L93 169L110 124L0 188Z')
    fill(color, 'M11 37L250 7L142 70L156 48L46 109Z')
    fill(ice, 'M46 54L165 32L77 82Z')
  },
  4({ fill, line, disc, ink, ice, color }) {
    fill(ink, 'M0 0H256V55Q180 33 119 114T0 136Z')
    for (let j = 0; j < 3; j++)
      line(
        j === 0 ? ice : j === 1 ? color : ink,
        10,
        'M0 ' + (67 + j * 35) + 'q50 44 117 -9T260 ' + (32 + j * 32),
      )
    disc(ice, 181, 119, 14)
    disc(ink, 224, 144, 7)
  },
  5({ ctx, fill, line, disc, ink, ice, color, area }) {
    const gold = area.variant === 5 ? '#ffe182' : '#ffcf70'
    fill('#160f33', 'M0 0H256V192H0Z')
    for (let j = 0; j < 6; j++) {
      const a = j * 27
      fill(j % 2 ? gold : color, 'M0 101L256 ' + a + 'L224 ' + (a + 15) + 'Z')
    }
    line(ice, 4, 'M0 182L120 138L246 182')
    disc(ink, 0, 93, 68)
    disc(gold, 0, 93, 58)
    disc(ink, 0, 93, 49)
    fill(color, 'M0 27L17 79L57 94L14 107L0 161Z')
    for (const x of [96, 168, 228]) {
      ctx.save()
      ctx.translate(x, 37)
      ctx.rotate(0.785)
      ctx.fillStyle = ice
      ctx.fillRect(-7, -7, 14, 14)
      ctx.restore()
    }
  },
}
