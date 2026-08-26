const TWO_PI = Math.PI * 2

function clamp(value, min, max) { return Math.min(max, Math.max(min, value)) }
function mod(value, divisor) { return ((value % divisor) + divisor) % divisor }
function randomBetween(min, max) { return min + Math.random() * (max - min) }

function makeParticles(count) {
  return Array.from({ length: count }, (_, index) => {
    const side = index % 2
    const depth = randomBetween(.25, 7.4)
    const lane = randomBetween(-1.65, 1.65)
    return { side, depth, lane, seed: Math.random(), x: (side ? 1 : -1) * randomBetween(.48, 2.85) + lane * .13 }
  })
}

function makeRibbons(count) {
  return Array.from({ length: count }, (_, index) => ({
    side: index % 2,
    seed: Math.random(),
    depth: randomBetween(.35, 7.2),
    startX: (index % 2 ? 1 : -1) * randomBetween(1.7, 3.3),
    startY: randomBetween(-2.2, 2.2),
    bend: randomBetween(-1.3, 1.3)
  }))
}

function makePhotons() {
  return Array.from({ length: 44 }, () => ({
    x: randomBetween(.02, .98),
    y: randomBetween(.09, .91),
    size: randomBetween(.65, 1.75),
    phase: Math.random(),
    drift: randomBetween(-.09, .09),
    side: Math.random() > .5 ? 1 : 0
  }))
}

function glyphFor(startedAt, width, height, forcedSide = null, forcedDirection = null) {
  const roll = Math.random()
  const side = forcedSide || (roll < .42 ? 'red' : roll < .84 ? 'blue' : roll < .92 ? 'gold' : 'rainbow')
  const lane = side === 'red' || side === 'blue'
  const up = forcedDirection || (Math.random() > .5 ? 1 : -1)
  return {
    letter: String.fromCharCode(65 + Math.floor(Math.random() * 26)),
    side,
    startedAt,
    duration: 3000 + Math.random() * 5000,
    size: 18 + Math.random() * 13,
    scatterX: lane ? (side === 'red' ? 1 : -1) * width * randomBetween(.92, 1.26) : width * randomBetween(-.22, .22),
    scatterY: lane ? height * randomBetween(-.63, .63) : height * up * randomBetween(.96, 1.12),
    spinZ: randomBetween(-1.05, 1.05),
    flip: randomBetween(1.25, 2.05),
    phase: Math.random() * TWO_PI,
    endScale: side === 'rainbow' ? 11.595 : side === 'gold' ? 2.83 : 6.734,
    startScale: side === 'rainbow' ? .38 : side === 'gold' ? .36 : .44
  }
}

function glyphBatch(startedAt, width, height) {
  const base = Array.from({ length: 3 }, () => glyphFor(startedAt, width, height))
  const rainbowCopies = base
    .filter(glyph => glyph.side === 'rainbow')
    .map(glyph => glyphFor(startedAt, width, height, 'rainbow', glyph.scatterY > 0 ? -1 : 1))
  return [...base, ...rainbowCopies]
}

export function createLobbyScene(canvas) {
  const context = canvas.getContext('2d', { alpha: true, desynchronized: true })
  if (!context) return { destroy() {}, setPointer() {}, burstCisdi() {} }

  let active = true
  let frame = 0
  let width = 1
  let height = 1
  let ratio = 1
  let particles = []
  let ribbons = []
  let photons = []
  let glyphs = []
  let cisdi = []
  let lastFrame = 0
  let lastGlyphAt = 0
  let cisdiTouched = false
  const pointer = { x: 0, y: 0, target: 0, force: 0, velocity: 0 }
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const colors = { red: 'rgb(242 91 79)', blue: 'rgb(82 162 249)', gold: 'rgb(239 190 92)' }

  const resize = () => {
    ratio = Math.min(window.devicePixelRatio || 1, 1.25)
    width = Math.max(1, window.innerWidth)
    height = Math.max(1, window.innerHeight)
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    particles = makeParticles(Math.min(430, Math.max(260, Math.floor(width / 3.5))))
    ribbons = makeRibbons(Math.max(24, Math.floor(width / 58)))
    photons = makePhotons()
    const fontSize = clamp(width * .0215, 19, 32)
    const left = clamp(width * .05, 28, 92)
    const top = clamp(height * .06, 28, 74)
    cisdi = [...'CISDI'].map((letter, index) => ({ letter, baseX: left + index * fontSize * .87, baseY: top, x: 0, y: 0, vx: 0, vy: 0, angle: index * 2.399, fontSize, burstUntil: 0 }))
  }

  const project = (x, y, depth) => [width * .5 + x / depth * width * .5, height * .5 - y / depth * height * .5]

  const deflect = (x, y, depth) => {
    if (!pointer.force) return [x, y]
    const distance = Math.hypot(x - pointer.x, y - pointer.y)
    const radius = 132 + 180 / Math.max(depth, .3)
    if (distance >= radius) return [x, y]
    const power = (1 - distance / radius) * pointer.force * (34 + 76 / Math.max(depth, .3))
    return [x + (x - pointer.x) / Math.max(distance, 1) * power, y + (y - pointer.y) / Math.max(distance, 1) * power]
  }

  const drawGrid = (seconds) => {
    context.save()
    context.globalAlpha = .16
    context.lineWidth = 1
    context.translate(mod(seconds * 3.2, 100), -mod(seconds * 1.55, 56))
    for (let x = -width; x < width * 2; x += 145) {
      context.strokeStyle = 'rgb(49 143 244 / .18)'
      context.beginPath()
      context.moveTo(x, 0)
      context.lineTo(x - height * .54, height)
      context.stroke()
    }
    context.restore()
  }

  const drawRibbons = (seconds) => {
    context.save()
    context.globalCompositeOperation = 'lighter'
    context.lineCap = 'round'
    for (const ribbon of ribbons) {
      context.strokeStyle = ribbon.side ? 'rgb(28 128 255 / .31)' : 'rgb(248 61 54 / .28)'
      context.lineWidth = ribbon.seed > .82 ? 1.7 : .82
      context.beginPath()
      for (let index = 0; index < 20; index += 1) {
        const progress = index / 19
        const ease = progress * progress
        const depth = mod(ribbon.depth + progress * 6.9 - seconds * (.34 + ribbon.seed * .48), 7.4) + .24
        const worldX = ribbon.startX * (1 - ease) + (ribbon.side ? 1 : -1) * .18 * ease + Math.sin(progress * 4.7 + ribbon.seed * 30) * .14
        const worldY = ribbon.startY * (1 - ease) + ribbon.bend * Math.sin(progress * Math.PI) * .62
        const [rawX, rawY] = project(worldX, worldY, depth)
        const [x, y] = deflect(rawX, rawY, depth)
        if (index) context.lineTo(x, y)
        else context.moveTo(x, y)
      }
      context.stroke()
    }
    context.restore()
  }

  const drawParticles = (seconds) => {
    context.save()
    context.globalCompositeOperation = 'lighter'
    for (const particle of particles) {
      const depth = mod(particle.depth - seconds * (.34 + particle.seed * .48), 7.4) + .24
      const waveX = particle.x + Math.sin(seconds * .7 + particle.seed * 27) * .035
      const waveY = particle.lane + Math.cos(seconds * .53 + particle.seed * 19) * .035
      const [rawX, rawY] = project(waveX, waveY, depth)
      const [x, y] = deflect(rawX, rawY, depth)
      const radius = clamp((2.2 + particle.seed * 4.8) / depth * 2.2, 1.1, 18)
      context.fillStyle = particle.side ? `rgb(26 128 255 / ${clamp((1.3 - depth / 7.4) * (.34 + particle.seed * .58), .05, .72)})` : `rgb(248 61 54 / ${clamp((1.3 - depth / 7.4) * (.34 + particle.seed * .58), .05, .72)})`
      context.beginPath()
      context.arc(x, y, radius, 0, TWO_PI)
      context.fill()
    }
    context.restore()
  }

  const drawPhotons = seconds => {
    context.save()
    context.globalCompositeOperation = 'lighter'
    for (const photon of photons) {
      const progress = mod(seconds * .055 + photon.phase, 1)
      const x = photon.x * width + photon.drift * width * progress
      const y = photon.y * height - height * .2 * progress
      const radius = photon.size * (2.4 + progress * 4.8)
      const gradient = context.createRadialGradient(x, y, 0, x, y, radius)
      gradient.addColorStop(0, 'rgb(255 251 224 / .95)')
      gradient.addColorStop(.3, photon.side ? 'rgb(114 181 255 / .55)' : 'rgb(255 132 99 / .5)')
      gradient.addColorStop(1, 'rgb(255 255 255 / 0)')
      context.fillStyle = gradient
      context.beginPath()
      context.arc(x, y, radius, 0, TWO_PI)
      context.fill()
    }
    context.restore()
  }

  const drawGlyph = (glyph, seconds) => {
    const progress = clamp((seconds * 1000 - glyph.startedAt) / glyph.duration, 0, 1)
    const x = width * .5 + glyph.scatterX * progress
    const y = height * .5 + glyph.scatterY * progress
    const scale = glyph.startScale + (glyph.endScale - glyph.startScale) * progress
    const flip = Math.cos(seconds * glyph.flip + glyph.phase)
    context.save()
    context.translate(x, y)
    context.rotate(glyph.spinZ * progress + Math.sin(seconds * .7 + glyph.phase) * .18)
    context.scale(scale * (.34 + Math.abs(flip) * .66), scale * (1 - Math.sin(seconds * glyph.flip * .7 + glyph.phase) * .1))
    context.font = `900 ${glyph.size}px ui-monospace, SFMono-Regular, Consolas, monospace`
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    if (glyph.side === 'rainbow') {
      const gradient = context.createLinearGradient(-glyph.size, -glyph.size, glyph.size, glyph.size)
      ;[['#ff1744', 0], ['#ff9100', .2], ['#ffea00', .36], ['#00e676', .52], ['#00b0ff', .68], ['#651fff', .84], ['#f500ff', 1]].forEach(([color, stop]) => gradient.addColorStop(stop, color))
      context.fillStyle = gradient
    } else context.fillStyle = colors[glyph.side]
    context.fillText(glyph.letter, 0, 0)
    context.restore()
  }

  const updateAndDrawGlyphs = seconds => {
    const now = seconds * 1000
    if (!lastGlyphAt) {
      lastGlyphAt = now
      glyphs.push(...glyphBatch(now, width, height))
    }
    while (now - lastGlyphAt >= 1000) {
      lastGlyphAt += 1000
      glyphs.push(...glyphBatch(lastGlyphAt, width, height))
    }
    glyphs = glyphs.filter(glyph => now - glyph.startedAt < glyph.duration)
    glyphs.forEach(glyph => drawGlyph(glyph, seconds))
  }

  const updateAndDrawCisdi = (seconds, frameScale) => {
    const fontSize = cisdi[0]?.fontSize || 20
    context.save()
    context.font = `800 ${fontSize}px ui-monospace, SFMono-Regular, Consolas, monospace`
    context.textAlign = 'left'
    context.textBaseline = 'top'
    for (const item of cisdi) {
      const flying = item.burstUntil > seconds * 1000
      if (flying) {
        item.vx *= Math.pow(.996, frameScale)
        item.vy *= Math.pow(.996, frameScale)
      } else {
        item.vx += -item.x * .0015 * frameScale
        item.vy += -item.y * .0015 * frameScale
        item.vx *= Math.pow(.987, frameScale)
        item.vy *= Math.pow(.987, frameScale)
        const speed = Math.hypot(item.vx, item.vy)
        if (speed > 2.7) { item.vx = item.vx / speed * 2.7; item.vy = item.vy / speed * 2.7 }
      }
      item.x += item.vx * frameScale
      item.y += item.vy * frameScale
      const actualX = item.baseX + item.x
      const actualY = item.baseY + item.y
      if (flying) {
        if ((actualX < 16 && item.vx < 0) || (actualX + fontSize > width - 16 && item.vx > 0)) item.vx *= -.62
        if ((actualY < 16 && item.vy < 0) || (actualY + fontSize > height - 16 && item.vy > 0)) item.vy *= -.62
      }
      context.save()
      context.translate(actualX, actualY + Math.sin(seconds * .8 + item.angle) * 4)
      context.rotate(Math.sin(seconds * .55 + item.angle) * .042)
      context.globalAlpha = .56 + Math.sin(seconds * .7 + item.angle) * .16
      context.fillStyle = 'rgb(218 231 246)'
      context.shadowColor = 'rgb(73 149 239 / .36)'
      context.shadowBlur = 9
      context.fillText(item.letter, 0, 0)
      context.restore()
    }
    context.restore()
  }

  const draw = (milliseconds = 0) => {
    if (!active) return
    const seconds = reducedMotion ? 0 : milliseconds * .00048
    const delta = lastFrame ? Math.min(50, milliseconds - lastFrame) : 16.7
    lastFrame = milliseconds
    const frameScale = delta / 16.7
    pointer.velocity += (pointer.target - pointer.force) * .12
    pointer.velocity *= .74
    pointer.force += pointer.velocity
    context.clearRect(0, 0, width, height)
    drawGrid(seconds)
    drawRibbons(seconds)
    drawParticles(seconds)
    drawPhotons(seconds)
    updateAndDrawGlyphs(seconds)
    updateAndDrawCisdi(seconds, frameScale)
    if (!reducedMotion) frame = requestAnimationFrame(draw)
  }

  resize()
  window.addEventListener('resize', resize, { passive: true })
  frame = requestAnimationFrame(draw)

  return {
    setPointer(clientX, clientY, isActive = true) {
      pointer.x = clientX
      pointer.y = clientY
      pointer.target = isActive ? 1 : 0
    },
    burstCisdi(clientX, clientY, pointerSpeed = 0) {
      if (!cisdi.length) return
      const first = cisdi[0]
      const last = cisdi[cisdi.length - 1]
      const inside = clientX >= first.baseX - 24 && clientX <= last.baseX + last.fontSize + 24 && clientY >= first.baseY - 24 && clientY <= first.baseY + first.fontSize + 24
      if (!inside) { cisdiTouched = false; return }
      if (cisdiTouched) return
      cisdiTouched = true
      const targets = [[width - 48, 48], [width - 64, height - 64], [64, height - 64], [width * .54, height - 56], [48, height * .48]]
      const speed = Math.min(5.2, 2.4 + pointerSpeed * .14)
      for (const [index, item] of cisdi.entries()) {
        const [targetX, targetY] = targets[index]
        const angle = Math.atan2(targetY - (item.baseY + item.y), targetX - (item.baseX + item.x))
        item.vx = Math.cos(angle) * speed
        item.vy = Math.sin(angle) * speed
        item.burstUntil = performance.now() + 4600
      }
    },
    destroy() {
      active = false
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }
}
