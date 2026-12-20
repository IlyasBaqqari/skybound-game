export const highlandPatterns = {
  Basecamp({ line, ink, ice }) {
    for (const x of [0, 80, 160]) line(x === 80 ? ice : ink, 37, 'M' + x + ' -10l66 106-66 106')
  },
  'Sunset Town'({ fill, line, disc, ink, color }) {
    disc('#ffcd5d', 0, 69, 63)
    for (let y = 86; y < 130; y += 14) line(color, 5, 'M0 ' + y + 'h70')
    fill('#652779', 'M0 192V137h39v-31h23v35h30V63h32v77h19v-32h25v-66h32v98h24v-39h32v91Z')
    fill(ink, 'M0 192v-44h28v-21h23v33h64v-33h43v-37h29v69h23V76h32v81h14v35Z')
  },
  'Pine Ridge'({ fill, line, ink, ice }) {
    fill('#087975', 'M0 122L90 28l70 74 65-44 40 30v114H0Z')
    for (const [x, y] of [
      [0, 63],
      [55, 88],
      [110, 46],
      [172, 71],
      [225, 22],
    ]) {
      fill(ink, 'M' + x + ' ' + y + 'l31 55h-13l23 36h-17l22 35h-92l22-35h-17l23-36h-13Z')
    }
    line(ice, 9, 'M0 26L55 58 128 4')
  },
  'High Peak'({ fill, ice }) {
    fill('#5996fc', 'M0 192V78l65 34L173 21l88 96v75Z')
    fill('#283667', 'M0 192V12l113 116 54-33 92 71v26Z')
    fill(ice, 'M0 12v71l23-14 22 26 8-29ZM173 21l-41 35 37-7 31 13Z')
  },
  'Windmill Hill'({ ctx, fill, disc, ink, ice }) {
    for (let i = 0; i < 4; i++) {
      ctx.save()
      ctx.translate(98, 95)
      ctx.rotate((i * Math.PI) / 2 + 0.25)
      fill(i % 2 ? ice : ink, 'M0 0L15 -85 56 -104 27 -23Z')
      ctx.restore()
    }
    disc('#ffe37f', 98, 95, 17)
    fill(ink, 'M218 0H256V192H202L234 98Z')
  },
  'Red Canyon'({ fill, line, ink }) {
    fill('#ffb44d', 'M0 152L47 88l28 32 50-103 47 100 51-78 36 48v110H0Z')
    fill('#93234b', 'M0 192v-85l38 17 22-18 40 34 76-94 28 44 52-73v175Z')
    line(ink, 31, 'M0 167L123 186 215 98 259 133')
  },
  'Orchard Farm'({ ctx, fill, line }) {
    for (const x of [10, 120])
      for (const y of [0, 96]) {
        ctx.save()
        ctx.translate(x, y)
        fill('#166c56', 'M16 84Q-6 18 83 12Q95 79 16 84')
        line('#dbff90', 7, 'M14 91L62 40')
        ctx.restore()
      }
  },
  'Sky Beacon'({ ctx, disc, ice }) {
    for (const r of [50, 104, 160, 218]) {
      ctx.beginPath()
      ctx.arc(0, 96, r, 0, Math.PI * 2)
      ctx.strokeStyle = r % 4 === 0 ? ice : '#0f245c'
      ctx.lineWidth = 19
      ctx.stroke()
    }
    disc('#ffdd32', 0, 96, 24)
  },
  'Hollow Keep'({ fill }) {
    fill('#a24b49', 'M0 160V51h36v39h38V51h35v39h40V51h40v39h32V51h39v134Z')
    fill('#392945', 'M0 192V80h17v38h40V80h35v38h40V80h35v38h40V80h32v38h19v74Z')
    fill('#f9cb6b', 'M0 46l34 56-34 60Z')
  },
  Switchyard({ line, ink, ice }) {
    for (let i = -2; i < 5; i++) line(i % 2 ? ink : ice, 24, 'M' + i * 70 + ' 205l110-220')
  },
  Breakwater({ line, ice }) {
    for (let y = 12; y < 205; y += 55)
      line(y === 67 ? ice : '#15409e', 22, 'M0 ' + y + 'q32 -40 64 0t64 0t64 0t64 0')
  },
  'Sunken Court'({ ctx, ice }) {
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 4; j++) {
        if ((i + j) % 2) continue
        ctx.fillStyle = i === 2 ? ice : '#44265c'
        ctx.fillRect(i * 48, j * 48, 48, 48)
      }
  },
  'Kite Bluff'({ fill, ice }) {
    for (const x of [32, 113, 194]) {
      fill(x === 113 ? '#f44b69' : '#19437b', 'M' + x + ' 10l38 57-38 97-38-97Z')
      fill(ice, 'M' + x + ' 10l38 57h-38Z')
    }
  },
  'Mirror Lake'({ ctx, fill, line }) {
    for (const y of [0, 192]) {
      ctx.save()
      ctx.translate(0, y)
      if (y) ctx.scale(1, -1)
      fill('#561544', 'M0 27L75 75 133 22 200 74 256 8V0H0Z')
      line('#ffc376', 9, 'M0 84H83L129 55 165 82H256')
      ctx.restore()
    }
  },
  Trails({ fill, line, ink, ice }) {
    fill(ink, 'M0 0h86L35 78h63L0 192Z')
    fill('#fff4b0', 'M0 0h56L0 85Z')
    line(ice, 18, 'M210 -15L143 91H212L135 208')
  },
}
