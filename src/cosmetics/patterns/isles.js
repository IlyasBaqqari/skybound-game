export const islesPatterns = {
  'Cala Verde'({ fill, line, disc, ice }) {
    for (const x of [0, 178]) {
      disc(ice, x, 103, 84)
      disc('#fc7421', x, 103, 74)
      for (let j = 0; j < 10; j++)
        line(
          '#fff388',
          5,
          'M' + x + ' 103l' + 72 * Math.sin(j * 0.628) + ' ' + 72 * Math.cos(j * 0.628),
        )
    }
    fill('#087f68', 'M66 38Q128 -25 153 6Q122 52 66 38')
  },
  'Mango Grove'({ ctx, fill, line, ink, color }) {
    fill('#063f48', 'M-10 -5H260V200H-10Z')
    for (let j = 0; j < 6; j++) {
      ctx.save()
      ctx.translate(j * 48, 90)
      ctx.rotate(j % 2 ? 0.57 : -0.57)
      fill(j % 2 ? color : '#ffb222', 'M0 70Q-53 11 0 -104Q53 -4 0 70')
      line(ink, 4, 'M0 -40V85')
      ctx.restore()
    }
  },
  'Mosaic Port'({ fill, ink, ice }) {
    for (let j = 0; j < 5; j++)
      for (let k = 0; k < 4; k++) {
        const x = j * 55,
          y = k * 52
        fill([ink, '#ffbb23', ice, '#27c9eb'][(k + j) % 4], 'M' + x + ' ' + y + 'h52v49Z')
      }
  },
  'Mt Brasa'({ fill, line, disc, ink }) {
    fill(ink, 'M0 47H35L172 157L256 118V192H0Z')
    fill('#ffb02a', 'M0 54L16 159L29 75L104 135L44 48Z')
    disc('#fff9a9', 0, 36, 24)
    for (let j = 0; j < 6; j++) line('#fffcca', 8, 'M' + (80 + j * 28) + ' 79l27 -54')
  },
  'Ember Vault'({ fill, line, color }) {
    fill('#48143b', 'M0 0H256V192H0Z')
    for (let j = 0; j < 4; j++) {
      const d = 'M' + (j * 77 - 20) + ' 201l31 -61 -13 -46 39 -32 -3 -78'
      line('#ff380c', 28, d)
      line(color, 8, d)
    }
  },
  'Vila Sol'({ fill, ink, ice }) {
    for (let j = 0; j < 6; j++)
      for (let k = 0; k < 3; k++) {
        const x = j * 46,
          y = 7 + k * 65 + (j % 2) * 23
        fill(
          [ice, '#f7691c', '#7142af', '#1a86ab', '#ffd13f'][(j * 3 + k) % 5],
          'M' + x + ' ' + y + 'h45v64h-45Z',
        )
        fill(ink, 'M' + (12 + x) + ' ' + (12 + y) + 'h19v27h-19Z')
      }
  },
  'West Fort'({ fill }) {
    for (const x of [0, 120, 240]) {
      fill('#422961', 'M' + x + ' 192V38h23v26h29V38h23v26h22V38h23V192Z')
      fill('#fff7af', 'M' + (x + 38) + ' 195v-74a22 22 0 0 1 44 0v74')
    }
  },
  'Ash Coast'({ fill, ink }) {
    for (let j = 0; j < 6; j++)
      fill(j % 2 ? ink : '#be4d42', 'M' + j * 54 + ' 0l54 89 -62 104h-35l62 -104 -54 -89Z')
  },
  'Mist Falls'({ line, disc, ink, ice }) {
    for (let j = 0; j < 6; j++) {
      line(j % 2 ? ice : '#0875ca', 19, 'M' + j * 46 + ' -20q44 48 11 114t5 114')
      disc(ink, j * 46, 125 + (j % 2) * 39, 8)
    }
  },
  'Sky Garden'({ fill, disc, color }) {
    fill('#069f83', 'M0 0H256V192H0Z')
    for (const x of [0, 128, 256]) {
      for (let j = 0; j < 7; j++)
        disc(
          j % 2 ? color : '#ff76b5',
          x + 39 * Math.cos(j * 0.898),
          93 + 40 * Math.sin(j * 0.898),
          23,
        )
      disc('#ffbd00', x, 93, 21)
    }
  },
  'Sail Loft'({ fill, line, ink, ice }) {
    for (const x of [0, 130]) {
      fill(ice, 'M' + x + ' 123l76 -103v103Z')
      fill('#ff7028', 'M' + (x + 82) + ' 22l35 102h-35Z')
      fill(ink, 'M' + x + ' 132h127l-20 22h-86Z')
    }
    line(ice, 8, 'M0 174q24 -20 48 0t48 0t48 0t48 0t48 0')
  },
  'Tide Pools'({ disc, ice }) {
    for (let j = 0; j < 6; j++) {
      const x = j * 49,
        y = 63 + (j % 2) * 69
      disc('#0d5596', x, y, 47)
      disc('#56c4ff', x, y, 35)
      disc(ice, x - 12, y - 11, 12)
    }
  },
  'Gale Point'({ fill, ink, ice, color }) {
    fill(ink, 'M0 0H256V192H0Z')
    fill(color, 'M0 43L256 10V135L0 80Z')
    fill('#fe6540', 'M0 46H32L52 195H0Z')
    fill(ice, 'M0 72H36L40 112H0ZM0 139H44L50 175H0Z')
  },
  'Wreck Bay'({ fill, line, disc, ink, ice, color }) {
    fill(ink, 'M0 0H256V192H0Z')
    for (const x of [0, 156]) {
      disc(ice, x, 43, 28)
      disc(ink, x, 43, 12)
      line(color, 15, 'M' + x + ' 61v100m-57 -48q52 101 114 0M' + (x - 41) + ' 91h82')
    }
  },
  'Drum Cove'({ disc, ink, ice, color }) {
    for (let j = 0; j < 5; j++) {
      disc(ink, j * 60, 96, 61)
      disc('#d63462', j * 60, 96, 48)
      disc(color, j * 60, 96, 32)
      disc(ice, j * 60, 96, 13)
    }
  },
  'Sun Temple'({ fill, line, disc, ink, ice }) {
    disc('#ffec71', 0, 91, 77)
    for (let j = 0; j < 5; j++)
      fill(ink, 'M' + (30 + j * 46) + ' 191v-' + (32 + j * 30) + 'h47v192Z')
    line(ice, 7, 'M0 143L188 8M119 192L256 89')
  },
  'Pearl Banks'({ fill, disc, ice, color }) {
    fill('#59216e', 'M0 0H256V192H0Z')
    for (let j = 0; j < 10; j++) {
      const x = j * 28,
        y = 92 + 61 * Math.sin(j * 0.76)
      disc(color, x, y, 24)
      disc(ice, x - 7, y - 6, 10)
    }
  },
  'Storm Wall'({ fill, ink, ice }) {
    for (let j = 0; j < 4; j++)
      fill(j % 2 ? ice : ink, 'M' + j * 77 + ' 0h59l-46 72h43l-107 120 39 -86h-38Z')
  },
  'Stilt Market'({ fill, line, disc, ink }) {
    for (const x of [0, 96, 192]) {
      line(ink, 9, 'M' + x + ' 0v192')
      disc('#ff5259', x, 92, 46)
      fill('#ffce39', 'M' + x + ' 43q-54 46 0 100q54 -54 0 -100')
    }
  },
  'Kelp Keys'({ line }) {
    for (let j = 0; j < 5; j++)
      line(j % 2 ? '#17653c' : '#064956', 24, 'M' + j * 63 + ' 210q-66 -104 0 -131t-9 -98')
  },
  'Kite Reef'({ fill, line, ice }) {
    fill('#ff4e6d', 'M0 0L114 92 0 192ZM114 92L256 0V192Z')
    fill('#ffcd28', 'M114 92L184 44L256 92L184 144Z')
    line(ice, 7, 'M0 0L256 192M256 0L0 192')
  },
  Sunbreak({ fill, line, disc, ink, ice, color }) {
    fill(ink, 'M0 0H256V192H0Z')
    disc(color, 114, 91, 76)
    for (let j = 0; j < 3; j++)
      line(j === 1 ? ice : '#0acacc', 15, 'M0 ' + (107 + j * 33) + 'q52 -39 116 0t154 -4')
  },
  'Sea lanes'({ fill, line, ice, color }) {
    fill('#0062a6', 'M0 0H256V192H0Z')
    for (let j = 0; j < 4; j++)
      line(j % 2 ? ice : color, 19, 'M0 ' + (j * 49 + 20) + 'q36 -27 72 0t72 0t72 0t72 0')
  },
}
