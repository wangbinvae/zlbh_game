import * as THREE from 'three'

const BOLT_COUNT = 3
const BOLT_POINTS = 15
const RING_POINTS = 22

// A deliberately small, reusable WebGL layer: only the targeted lightning is
// rendered here. Cracks and incorrect-key feedback stay in CSS with the glyph.
export function createTypingVfx(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
  renderer.setClearColor(0x000000, 0)
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const bolts = Array.from({ length: BOLT_COUNT }, () => {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BOLT_POINTS * 3), 3))
    const material = new THREE.LineBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    const line = new THREE.Line(geometry, material)
    scene.add(line)
    return { geometry, material, life: 0 }
  })
  const ringGeometry = new THREE.BufferGeometry()
  ringGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((RING_POINTS + 1) * 3), 3))
  const ringMaterial = new THREE.LineBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  const ring = new THREE.Line(ringGeometry, ringMaterial)
  scene.add(ring)
  let ringLife = 0
  let frame = 0
  let previous = 0
  let destroyed = false

  function resize() {
    const rect = canvas.getBoundingClientRect()
    renderer.setSize(Math.max(1, rect.width), Math.max(1, rect.height), false)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()

  function animate(time) {
    if (destroyed) return
    const delta = Math.min((time - previous) / 1000 || 0, .035)
    previous = time
    let hasLife = false
    bolts.forEach((bolt, index) => {
      if (bolt.life <= 0) return
      bolt.life -= delta
      bolt.material.opacity = Math.max(0, Math.min(1, bolt.life * 5)) * (index === 0 ? 1 : .62)
      hasLife = true
    })
    if (ringLife > 0) {
      ringLife -= delta
      ringMaterial.opacity = Math.max(0, Math.min(1, ringLife * 4))
      const scale = 1 + (1 - Math.max(0, ringLife) / .34) * 1.8
      ring.scale.setScalar(scale)
      hasLife = true
    }
    renderer.render(scene, camera)
    frame = hasLife ? requestAnimationFrame(animate) : 0
  }

  function ensureAnimation() {
    if (frame) return
    previous = performance.now()
    frame = requestAnimationFrame(animate)
  }

  function drawBolt(bolt, target, branch, power, color) {
    const attribute = bolt.geometry.attributes.position
    const endX = target.x * 2 - 1
    const endY = 1 - target.y * 2
    for (let point = 0; point < BOLT_POINTS; point += 1) {
      const progress = point / (BOLT_POINTS - 1)
      const taper = Math.sin(progress * Math.PI) * (.024 + power * .017)
      const zigzag = point === 0 || point === BOLT_POINTS - 1 ? 0 : (Math.random() - .5) * taper * 3.2
      attribute.setXYZ(point, endX + branch * (1 - progress) * .18 + zigzag, 1 + (endY - 1) * progress, 0)
    }
    attribute.needsUpdate = true
    bolt.material.color.set(color)
    bolt.life = .34 + (branch === 0 ? .06 : 0)
  }

  function strike({ target, tone, power = 1 }) {
    const safeTarget = { x: Math.max(.02, Math.min(.98, target.x)), y: Math.max(.04, Math.min(.96, target.y)) }
    const branches = [0, -.62, .58]
    bolts.forEach((bolt, index) => drawBolt(bolt, safeTarget, branches[index], power, tone))
    const attribute = ringGeometry.attributes.position
    const x = safeTarget.x * 2 - 1
    const y = 1 - safeTarget.y * 2
    for (let point = 0; point <= RING_POINTS; point += 1) {
      const angle = (point / RING_POINTS) * Math.PI * 2
      attribute.setXYZ(point, x + Math.cos(angle) * .05 * power, y + Math.sin(angle) * .018 * power, 0)
    }
    attribute.needsUpdate = true
    ring.position.set(0, 0, 0)
    ring.scale.setScalar(1)
    ringMaterial.color.set(tone)
    ringLife = .34
    ensureAnimation()
  }

  return {
    strike,
    destroy() {
      destroyed = true
      observer.disconnect()
      cancelAnimationFrame(frame)
      bolts.forEach(({ geometry, material }) => { geometry.dispose(); material.dispose() })
      ringGeometry.dispose()
      ringMaterial.dispose()
      renderer.dispose()
    },
  }
}
