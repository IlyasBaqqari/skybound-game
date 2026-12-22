export const riftPatterns = {
  'Amber Gate'({ fill, line, ink }) {
    fill(ink, 'M0 192V87L65 20V192H102V25H193V192H231V0H0Z')
    line('#ffdf79', 14, 'M0 60L84 8V192M137 188V80L165 55V192')
  },
  'Silk Bazaar'({ fill, disc, ink, ice }) {
    for (let i = 0; i < 6; i++) {
      const x = i * 48
      fill(i % 2 ? '#8e2661' : ice, 'M' + x + ' 0h48v80q-24 62-48 0Z')
      disc(ink, x, 146, 12)
    }
    fill(ink, 'M0 185L42 154 90 185 138 154 186 185 234 154 270 185V200H0Z')
  },
  'Palm Reach'({ ctx, fill, line, disc, ink, ice }) {
    disc('#fff1a2', 0, 76, 55)
    line(ink, 12, 'M90 192Q145 85 113 55')
    for (let j = -2; j < 4; j++) {
      ctx.save()
      ctx.translate(113, 59)
      ctx.rotate(j * 0.9)
      fill(ink, 'M0 0Q44 -53 90 8Q42 -8 0 0')
      ctx.restore()
    }
    line(ice, 7, 'M0 131h58M0 153h36')
  },
  Sunspire({ ctx, fill, line, disc, ink }) {
    disc('#ffb52c', 0, 90, 73)
    for (let j = 0; j < 7; j++) {
      ctx.save()
      ctx.translate(0, 90)
      ctx.rotate(j * 0.51 - 1.5)
      fill('#ee622e', 'M84 -6L164 0 84 6Z')
      ctx.restore()
    }
    fill(ink, 'M0 192V77h21v19h30v27h31v26h37v20h58v23Z')
    line('#ffebad', 8, 'M0 108h20M0 138h49M0 172h83')
  },
  'Wind Dunes'({ fill, ink }) {
    for (let j = 0; j < 4; j++)
      fill(j % 2 ? ink : '#ffd8b2', 'M0 ' + j * 47 + 'q57 54 115 0t150 0v61q-92 -54-150 0t-115 0Z')
  },
  'Split Crown'({ fill, ink }) {
    fill(ink, 'M0 11L94 110 154 44 177 109 256 0V192H0Z')
    fill('#ffd278', 'M0 76L96 156 150 98 182 163 256 89V122L185 197 143 147 95 185 0 117Z')
  },
  'Jade Steps'({ line, ice }) {
    for (let j = -1; j < 4; j++)
      line(j % 2 ? '#166054' : ice, 23, 'M' + j * 85 + ' 205v-62h43V91h43V39h43V-20')
  },
  Starwatch({ ctx, fill, ink }) {
    fill(ink, 'M0 0H256L157 37 69 170 0 192Z')
    for (const [x, y, r] of [
      [0, 73, 49],
      [80, 50, 18],
      [150, 98, 34],
      [220, 143, 20],
    ]) {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(r, r)
      fill('#fff4b4', 'M0 -1L.2 -.2 1 0 .2 .2 0 1 -.2 .2 -1 0 -.2 -.2Z')
      ctx.restore()
    }
  },
  'Sand Vault'({ fill, line }) {
    for (const x of [0, 99, 198]) {
      fill(
        '#4e324d',
        'M' + x + ' 0h75v22h-8v12h-9v124h9v12h8v24h-75v-24h8v-12h9V34H' + (x + 8) + 'V22h-8Z',
      )
      line('#f5c45c', 8, 'M' + (x + 38) + ' 40v112')
    }
  },
  'Copper Mine'({ fill, line, ink, ice }) {
    fill('#9e4439', 'M0 0H47L213 192H166Z')
    for (let j = 0; j < 5; j++) line(ink, 13, 'M' + (j * 49 - 10) + ' 0L' + (j * 49 - 150) + ' 195')
    line(ice, 6, 'M0 18L136 192M48 0L213 192')
  },
  'Blue Locks'({ ctx, line, disc, ink, ice, color }) {
    for (const x of [0, 156]) {
      disc(ink, x, 96, 72)
      disc(color, x, 96, 55)
      for (let j = 0; j < 4; j++) {
        ctx.save()
        ctx.translate(x, 96)
        ctx.rotate(j * 0.785)
        line(ink, 10, 'M-80 0H80')
        ctx.restore()
      }
      disc(ice, x, 96, 14)
    }
  },
  'Prism Beds'({ fill, ice }) {
    for (const [x, y] of [
      [0, 21],
      [74, 79],
      [143, 7],
      [211, 61],
    ]) {
      fill('#442377', 'M' + x + ' ' + y + 'l33 36v155h-66V' + (y + 36) + 'Z')
      fill(ice, 'M' + x + ' ' + y + 'l-33 36 33 94Z')
    }
  },
  Sailport({ fill, line, disc, ink, ice }) {
    disc('#ff8254', 0, 63, 53)
    fill(ink, 'M98 9L54 132H162ZM14 141H204L155 179H48Z')
    fill(ice, 'M115 10L187 125H237Z')
    line('#337695', 10, 'M0 180q22 -16 44 0t44 0t44 0t44 0t44 0t44 0')
  },
  Moonwell({ fill, disc, ice, color }) {
    fill('#33214a', 'M0 192V147Q184 240 256 13V192Z')
    disc('#fff6df', 70, 76, 66)
    disc(color, 99, 56, 57)
    fill(ice, 'M119 45L127 75 155 85 127 94 119 124 110 94 85 85 110 75Z')
  },
  'Caravan trails'({ fill, ink, ice, color }) {
    for (let n = 0; n < 3; n++) {
      const x = 54 + n * 87
      fill(ink, 'M' + x + ' 8l38 88-38 88-38-88Z')
      fill(n % 2 ? color : ice, 'M' + x + ' 47l19 49-19 49-19-49Z')
    }
  },
}
