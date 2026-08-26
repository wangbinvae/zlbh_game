import * as THREE from 'three'
import { TTFLoader } from 'three/addons/loaders/TTFLoader.js'
import { Font } from 'three/addons/loaders/FontLoader.js'
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

const palette = { waiting: 0x163247, current: 0xffc35a, correct: 0x49d8ff, error: 0xff4d62 }
const stateOf = value => value === 'pending' ? 'waiting' : value || 'waiting'

function createArena(scene) {
  const arena = new THREE.Group()
  const metal = new THREE.MeshPhysicalMaterial({ color: 0x07101c, metalness: .94, roughness: .2, clearcoat: 1, clearcoatRoughness: .16 })
  const deckMaterial = new THREE.MeshPhysicalMaterial({ color: 0x0d2638, metalness: .88, roughness: .27, clearcoat: .82, clearcoatRoughness: .2 })
  const insetMaterial = new THREE.MeshStandardMaterial({ color: 0x123b52, metalness: .7, roughness: .31, emissive: 0x061a29, emissiveIntensity: .45 })
  const base = new THREE.Mesh(new THREE.CylinderGeometry(8.4, 9.05, .66, 80), metal)
  base.position.y = -.5; base.castShadow = base.receiveShadow = true; arena.add(base)
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(7.85, 8.22, .22, 80), deckMaterial)
  deck.position.y = -.06; deck.castShadow = deck.receiveShadow = true; arena.add(deck)
  const inlay = new THREE.Mesh(new THREE.CylinderGeometry(5.7, 5.7, .018, 64), insetMaterial)
  inlay.position.y = .065; inlay.receiveShadow = true; arena.add(inlay)
  const rim = new THREE.Mesh(new THREE.TorusGeometry(7.95, .085, 10, 80), new THREE.MeshStandardMaterial({ color: 0x163e59, emissive: 0x1174ab, emissiveIntensity: 1.5, metalness: .8, roughness: .22 }))
  rim.position.y = .1; rim.rotation.x = Math.PI / 2; arena.add(rim)
  const innerRim = new THREE.Mesh(new THREE.TorusGeometry(5.72, .035, 8, 64), new THREE.MeshStandardMaterial({ color: 0x154862, emissive: 0x167aae, emissiveIntensity: 1.1, metalness: .85, roughness: .25 }))
  innerRim.position.y = .11; innerRim.rotation.x = Math.PI / 2; arena.add(innerRim)
  for (let index = 0; index < 12; index += 1) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(.052, .024, 4.55), metal)
    spoke.position.set(0, .09, -2.25); spoke.rotation.y = index / 12 * Math.PI * 2; arena.add(spoke)
  }
  for (const side of [-1, 1]) {
    const brace = new THREE.Group(); brace.position.set(side * 7.25, .58, -1.8); brace.rotation.z = side * -.18
    const column = new THREE.Mesh(new THREE.CylinderGeometry(.16, .22, 2.3, 10), metal); column.castShadow = true; brace.add(column)
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(.42, .12, .42), new THREE.MeshStandardMaterial({ color: 0x2c9fdb, emissive: 0x2c9fdb, emissiveIntensity: 2.4, metalness: .6, roughness: .22 })); lamp.position.y = 1.15; brace.add(lamp)
    arena.add(brace)
  }
  scene.add(arena)
  return { arena, inlay, materials: [metal, deckMaterial, insetMaterial] }
}

export function createTypingStage3d(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65)); renderer.setClearColor(0x02060b, 1); renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .72; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x02060b, .045)
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 100); const home = new THREE.Vector3(0, 5.35, 13.2); camera.position.copy(home); camera.lookAt(0, .55, 0)
  const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), .5, .82, .45))
  const environment = new RoomEnvironment(); const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(environment, .03).texture; pmrem.dispose(); environment.dispose()
  scene.add(new THREE.HemisphereLight(0x6fcaff, 0x010207, 1.35))
  const key = new THREE.DirectionalLight(0xd8f4ff, 2.05); key.position.set(-5, 8, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = key.shadow.camera.bottom = -10; key.shadow.camera.right = key.shadow.camera.top = 10; scene.add(key)
  const rimLight = new THREE.PointLight(0x218ed1, 4.2, 22, 2); rimLight.position.set(0, 4.2, -5); scene.add(rimLight)
  const arena = createArena(scene); const glyphRoot = new THREE.Group(); glyphRoot.position.y = 1.04; scene.add(glyphRoot)
  const letterLights = Array.from({ length: 12 }, () => { const light = new THREE.PointLight(0x45d9ff, 0, 6.4, 2); light.position.y = .3; scene.add(light); return light })
  let font = null, text = '', states = [], glyphs = [], alive = true, frame = 0
  function resize() { const rect = canvas.getBoundingClientRect(); const width = Math.max(1, rect.width); const height = Math.max(1, rect.height); renderer.setSize(width, height, false); composer.setSize(width, height); camera.aspect = width / height; camera.updateProjectionMatrix() }
  const observer = new ResizeObserver(resize); observer.observe(canvas); resize()
  function clearGlyphs() { glyphs.forEach(({ group, geometry, face, side }) => { glyphRoot.remove(group); geometry.dispose(); face.dispose(); side.dispose() }); glyphs = [] }
  function updateLightPools() {
    letterLights.forEach(light => { light.intensity = 0 })
    glyphs.filter(glyph => glyph.state !== 'waiting').slice(-12).forEach((glyph, index) => { const light = letterLights[index]; glyph.group.getWorldPosition(light.position); light.position.y = .38; light.color.setHex(palette[glyph.state] || palette.correct); light.intensity = glyph.state === 'current' ? 2.7 : .82 })
    const charged = glyphs.filter(glyph => glyph.state !== 'waiting').length; arena.inlay.material.emissive.setHex(charged ? 0x0b4c6b : 0x061a29); arena.inlay.material.emissiveIntensity = .42 + Math.min(charged, 10) * .055
  }
  function rebuildGlyphs() {
    clearGlyphs(); if (!font) return
    const chars = [...text]; const perRow = chars.length > 12 ? 10 : Math.max(chars.length, 1); const spacing = chars.length > 12 ? .92 : 1.06
    chars.forEach((character, index) => {
      const state = stateOf(states[index]); const color = palette[state] || palette.waiting
      const geometry = new TextGeometry(character, { font, size: .86, depth: .27, curveSegments: 6, bevelEnabled: true, bevelThickness: .018, bevelSize: .014, bevelSegments: 2 }); geometry.computeBoundingBox(); geometry.center()
      const bodyColor = state === 'waiting' ? 0x19374d : state === 'current' ? 0xffcf82 : state === 'error' ? 0xff6b78 : 0x7ce6ff
      const face = new THREE.MeshPhysicalMaterial({ color: bodyColor, metalness: .8, roughness: .22, clearcoat: 1, clearcoatRoughness: .13, emissive: color, emissiveIntensity: state === 'waiting' ? .025 : state === 'current' ? .78 : .34 })
      const side = new THREE.MeshPhysicalMaterial({ color, metalness: .94, roughness: .28, clearcoat: .86, clearcoatRoughness: .18, emissive: color, emissiveIntensity: state === 'waiting' ? .01 : .16 })
      const mesh = new THREE.Mesh(geometry, [face, side]); mesh.castShadow = mesh.receiveShadow = true
      const group = new THREE.Group(); const row = Math.floor(index / perRow); const column = index % perRow; const rowCount = Math.min(perRow, chars.length - row * perRow)
      group.position.set((column - (rowCount - 1) / 2) * spacing, row ? -.66 : .25, row ? -.16 : 0); group.rotation.set(-.14, (column - (rowCount - 1) / 2) * -.035, 0); group.add(mesh); glyphRoot.add(group)
      glyphs.push({ character, position: group.position.clone(), material: face, state, crackLevel: 0, group, geometry, face, side, mesh })
    })
    updateLightPools()
    canvas.dataset.glyphCount = String(glyphs.length)
  }
  function setText(nextText, nextStates) { const changed = nextText !== text || nextStates.join('|') !== states.join('|'); text = nextText; states = [...nextStates]; if (changed) rebuildGlyphs() }
  function animate(time) {
    if (!alive) return
    const current = glyphs.find(glyph => glyph.state === 'current'); if (current) current.mesh.scale.setScalar(1 + Math.sin(time * .006) * .035); glyphs.filter(glyph => glyph !== current).forEach(glyph => glyph.mesh.scale.setScalar(1))
    camera.position.set(home.x + Math.sin(time * .00032) * .11, home.y + Math.sin(time * .00021) * .05, home.z); camera.lookAt(0, .56, 0); composer.render(); frame = requestAnimationFrame(animate)
  }
  frame = requestAnimationFrame(animate)
  new TTFLoader().load('/fonts/arena-cn.ttf', loaded => { if (!alive) return; font = new Font(loaded); canvas.dataset.fontState = 'ready'; rebuildGlyphs() }, undefined, error => { canvas.dataset.fontState = `error:${error?.message || 'unknown'}`; console.error('竞技场中文字体加载失败', error) })
  return { setText, destroy() { alive = false; observer.disconnect(); cancelAnimationFrame(frame); clearGlyphs(); letterLights.forEach(light => scene.remove(light)); arena.arena.traverse(item => item.geometry?.dispose()); arena.materials.forEach(material => material.dispose()); composer.dispose(); renderer.dispose() } }
}
