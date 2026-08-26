import * as THREE from 'three'
import {
  ARENA_PLATFORM_RADIUS,
  ENERGY_CHAMBER_CENTER_Y,
  ENERGY_CHAMBER_HEIGHT,
  ENERGY_CHAMBER_RADIUS,
  ENERGY_CHAMBER_TOP_Y,
  ENERGY_DECK_SURFACE_Y,
} from './ArenaLayout'

const fieldVertexShader = `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDirection;
  void main() {
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    vUv = uv;
    vNormalView = normalize(normalMatrix * normal);
    vViewDirection = normalize(-viewPosition.xyz);
    gl_Position = projectionMatrix * viewPosition;
  }
`

const fieldFragmentShader = `
  uniform vec3 fieldColor;
  uniform float fieldOpacity;
  uniform float energy;
  uniform float seed;
  uniform float time;
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDirection;

  float hash(vec2 point) {
    return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 point) {
    vec2 cell = floor(point);
    vec2 local = fract(point);
    local = local * local * (3.0 - 2.0 * local);
    return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), local.x), mix(hash(cell + vec2(0.0, 1.0)), hash(cell + 1.0), local.x), local.y);
  }

  void main() {
    float verticalFade = smoothstep(0.0, 0.13, vUv.y) * smoothstep(0.0, 0.13, 1.0 - vUv.y);
    float distortion = noise(vec2(vUv.x * 18.0 + seed, vUv.y * 5.0 - time * 0.12));
    float filaments = pow(max(0.0, sin((vUv.x * 23.0 + distortion * 0.11 + time * 0.018) * 6.28318)), 20.0);
    float drifting = smoothstep(0.76, 0.98, noise(vec2(vUv.x * 38.0 + seed * 3.0, vUv.y * 8.0 - time * 0.2)));
    float fragments = smoothstep(0.48, 0.9, noise(vec2(vUv.x * 13.0 + seed, vUv.y * 15.0 - time * 0.24)));
    float pulse = pow(max(0.0, sin(vUv.y * 36.0 - time * 1.7 + distortion * 5.0)), 24.0);
    float fresnel = pow(1.0 - abs(dot(normalize(vNormalView), normalize(vViewDirection))), 3.0);
    float response = 0.72 + energy * 0.72;
    float alpha = (filaments * fragments * 0.046 + drifting * 0.022 + pulse * 0.018 + fresnel * 0.003) * verticalFade * fieldOpacity * response;
    if (alpha < 0.006) discard;
    vec3 energized = mix(fieldColor, vec3(0.62, 0.94, 1.0), energy * 0.34 + pulse * 0.12);
    gl_FragColor = vec4(energized, alpha);
  }
`

function physical(parameters) {
  return new THREE.MeshPhysicalMaterial(parameters)
}

function createCylinder(radius, height, material, segments = 128) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, segments), material)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function createRing(radius, tube, material, arc = Math.PI * 2) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 16, 128, arc), material)
  mesh.rotation.x = Math.PI / 2
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function createAnnulus(outerRadius, innerRadius, depth, material) {
  const shape = new THREE.Shape()
  shape.absarc(0, 0, outerRadius, 0, Math.PI * 2, false)
  const hole = new THREE.Path()
  hole.absarc(0, 0, innerRadius, 0, Math.PI * 2, true)
  shape.holes.push(hole)
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.04, bevelThickness: 0.04, curveSegments: 96 })
  geometry.center()
  geometry.rotateX(Math.PI / 2)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function createFieldMaterial(color, opacity, seed) {
  return new THREE.ShaderMaterial({
    uniforms: {
      fieldColor: { value: new THREE.Color(color) },
      fieldOpacity: { value: opacity },
      energy: { value: 0 },
      seed: { value: seed },
      time: { value: 0 },
    },
    vertexShader: fieldVertexShader,
    fragmentShader: fieldFragmentShader,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  })
}

function setAssetShadows(root) {
  root.traverse(object => {
    if (!object.isMesh) return
    object.castShadow = true
    object.receiveShadow = true
  })
}

function tuneLegacyPlatformMaterials(root) {
  root.traverse(object => {
    if (!object.isMesh) return
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    materials.filter(Boolean).forEach(material => {
      material.color?.set(0x4c8b9b)
      material.emissive?.set(0x0b2933)
      if ('emissiveIntensity' in material) material.emissiveIntensity = 0.24
      if ('metalness' in material) material.metalness = 0.46
      if ('roughness' in material) material.roughness = 0.4
      material.needsUpdate = true
    })
  })
}

export class ArenaScene {
  constructor(assetManager) {
    this.assetManager = assetManager
    this.fieldMaterials = []
    this.energyBands = []
    this.targetEnergy = 0
    this.energy = 0
  }

  mount(scene, manifest = {}) {
    this.scene = scene
    this.arena = new THREE.Group()
    this.arena.userData.structure = 'industrial-energy-chamber'
    this.arena.userData.energyField = 'open-filament-field'
    scene.add(this.arena)
    this.ready = this.loadAssets(manifest).then(assets => {
      if (!this.destroyed) this.createFallback(assets)
      return this
    }).catch(error => {
      if (!this.destroyed) {
        this.arena.userData.assetError = error.message
        this.createFallback()
      }
      return this
    })
    return this.ready
  }

  loadAssets(manifest = {}) { return this.assetManager.loadBundle(manifest) }

  mountAsset(asset, parent, { position = [0, 0, 0], targetDiameter, floorY, legacyMaterial = false } = {}) {
    if (!asset?.scene) return false
    const model = asset.scene.clone(true)
    model.updateMatrixWorld(true)
    const bounds = new THREE.Box3().setFromObject(model)
    const size = bounds.getSize(new THREE.Vector3())
    const center = bounds.getCenter(new THREE.Vector3())
    const scale = targetDiameter ? targetDiameter / Math.max(size.x, size.z) : 1
    model.scale.setScalar(scale)
    model.position.set(
      position[0] - center.x * scale,
      floorY === undefined ? position[1] : floorY - bounds.min.y * scale,
      position[2] - center.z * scale,
    )
    setAssetShadows(model)
    if (legacyMaterial) tuneLegacyPlatformMaterials(model)
    parent.add(model)
    return true
  }

  createFallback(assets = {}) {
    const materials = this.createMaterials()
    this.createEnvironment(materials)
    const baseLoaded = this.mountAsset(assets.arenaBase, this.arena, { targetDiameter: ARENA_PLATFORM_RADIUS, floorY: -1.4, legacyMaterial: true })
    if (!baseLoaded) {
      const ringLoaded = this.mountAsset(assets.energyRing, this.arena, { position: [0, ENERGY_CHAMBER_TOP_Y, 0] })
      const coreLoaded = this.mountAsset(assets.energyCore, this.arena, { position: [0, ENERGY_CHAMBER_CENTER_Y, 0] })
      this.createCircularArenaBase(materials)
      if (!ringLoaded) this.createEnergyRing(materials)
      if (!coreLoaded) this.createEnergyField()
    }
    if (assets.environment?.isTexture) {
      this.scene.environment = assets.environment
      this.scene.environmentIntensity = 0.82
    }
    this.arena.userData.assetMode = baseLoaded ? 'selected-platform' : 'fallback'
  }

  createMaterials() {
    return {
      floor: physical({ color: 0x0b171d, metalness: 0.58, roughness: 0.58, clearcoat: 0.14 }),
      armor: physical({ color: 0x111d24, metalness: 0.94, roughness: 0.25, clearcoat: 0.72, clearcoatRoughness: 0.16, envMapIntensity: 1.05 }),
      armorLight: physical({ color: 0x263943, metalness: 0.87, roughness: 0.22, clearcoat: 0.68, clearcoatRoughness: 0.14, envMapIntensity: 1.12 }),
      panel: physical({ color: 0x1b2b32, metalness: 0.8, roughness: 0.36, clearcoat: 0.42, clearcoatRoughness: 0.23, envMapIntensity: 0.92 }),
      inset: physical({ color: 0x07141a, metalness: 0.72, roughness: 0.44, clearcoat: 0.2, envMapIntensity: 0.74 }),
      receiver: physical({ color: 0x10272e, metalness: 0.68, roughness: 0.38, clearcoat: 0.46, clearcoatRoughness: 0.22, envMapIntensity: 0.9 }),
      cyan: physical({ color: 0x2b6876, emissive: 0x1686a0, emissiveIntensity: 0.7, metalness: 0.61, roughness: 0.24, clearcoat: 0.6 }),
      cyanDim: physical({ color: 0x173d48, emissive: 0x0d5f73, emissiveIntensity: 0.32, metalness: 0.66, roughness: 0.3, clearcoat: 0.45 }),
      redDim: physical({ color: 0x3a2429, emissive: 0x6a2029, emissiveIntensity: 0.26, metalness: 0.68, roughness: 0.32, clearcoat: 0.4 }),
    }
  }

  createEnvironment(materials) {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), materials.floor)
    floor.position.y = -1.42
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    this.arena.add(floor)

    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(25, 25, 11, 96, 1, true),
      physical({ color: 0x0a171d, metalness: 0.54, roughness: 0.62, side: THREE.BackSide }),
    )
    wall.position.y = 2.8
    wall.receiveShadow = true
    this.arena.add(wall)

    for (const radius of [11.5, 15.5, 21]) {
      const ring = createRing(radius, 0.018, materials.cyanDim)
      ring.position.y = -1.38
      this.arena.add(ring)
    }
  }

  createCircularArenaBase(materials) {
    const base = new THREE.Group()
    const foundation = createCylinder(ARENA_PLATFORM_RADIUS, 1.04, materials.armor)
    foundation.position.y = -0.9
    const lowerFrame = createCylinder(8.35, 0.3, materials.armorLight)
    lowerFrame.position.y = -0.28
    const shoulder = createCylinder(7.92, 0.27, materials.panel)
    shoulder.position.y = 0.02
    const receiver = createCylinder(6.62, 0.22, materials.receiver)
    receiver.name = 'energy-chamber-deck'
    receiver.position.y = ENERGY_DECK_SURFACE_Y - 0.11
    base.add(foundation, lowerFrame, shoulder, receiver)

    ;[
      [8.52, 0.18, -0.38, materials.armorLight],
      [7.9, 0.075, 0.16, materials.cyanDim],
      [6.67, 0.085, ENERGY_DECK_SURFACE_Y + 0.015, materials.cyan],
      [5.15, 0.035, ENERGY_DECK_SURFACE_Y + 0.025, materials.cyanDim],
    ].forEach(([radius, tube, y, material]) => {
      const ring = createRing(radius, tube, material)
      ring.position.y = y
      base.add(ring)
    })

    const panelCount = 16
    for (let index = 0; index < panelCount; index += 1) {
      const start = index * Math.PI * 2 / panelCount + 0.025
      const panel = new THREE.Mesh(
        new THREE.RingGeometry(6.86, 7.7, 12, 1, start, Math.PI * 2 / panelCount - 0.05),
        index % 2 === 0 ? materials.armorLight : materials.panel,
      )
      panel.rotation.x = -Math.PI / 2
      panel.position.y = 0.245 + (index % 2) * 0.025
      panel.castShadow = panel.receiveShadow = true
      base.add(panel)
    }

    const ribGeometry = new THREE.BoxGeometry(0.82, 0.12, 0.24)
    for (let index = 0; index < 12; index += 1) {
      const angle = index * Math.PI / 6
      const rib = new THREE.Mesh(ribGeometry, index % 3 === 0 ? materials.cyanDim : materials.inset)
      rib.position.set(Math.cos(angle) * 7.44, 0.39, Math.sin(angle) * 7.44)
      rib.rotation.y = -angle
      rib.castShadow = rib.receiveShadow = true
      base.add(rib)
    }

    const redArc = createRing(7.9, 0.04, materials.redDim, Math.PI * 0.88)
    const redPivot = new THREE.Group()
    redPivot.position.y = 0.22
    redPivot.rotation.y = Math.PI * 0.06
    redPivot.add(redArc)
    const blueArc = createRing(7.9, 0.04, materials.cyanDim, Math.PI * 0.88)
    const bluePivot = new THREE.Group()
    bluePivot.position.y = 0.22
    bluePivot.rotation.y = Math.PI * 1.06
    bluePivot.add(blueArc)
    base.add(redPivot, bluePivot)
    this.arena.add(base)
    this.lowerRotor = base
  }

  createEnergyRing(materials) {
    const ringAssembly = new THREE.Group()
    ringAssembly.position.y = ENERGY_CHAMBER_TOP_Y

    const crownHousing = createAnnulus(6.86, 5.68, 0.28, materials.armor)
    crownHousing.position.y = 0.08
    const outerCrown = createRing(6.72, 0.28, materials.armor)
    const midCrown = createRing(6.15, 0.13, materials.armorLight)
    const energyConduit = createRing(5.72, 0.085, materials.cyan)
    outerCrown.position.y = 0.16
    midCrown.position.y = -0.04
    energyConduit.position.y = -0.18
    ringAssembly.add(crownHousing, outerCrown, midCrown, energyConduit)

    for (let index = 0; index < 12; index += 1) {
      const start = index * Math.PI / 6 + 0.035
      const plate = new THREE.Mesh(
        new THREE.RingGeometry(5.82, 6.58, 10, 1, start, Math.PI / 6 - 0.07),
        index % 3 === 0 ? materials.armorLight : materials.panel,
      )
      plate.rotation.x = -Math.PI / 2
      plate.position.y = -0.105
      plate.castShadow = plate.receiveShadow = true
      ringAssembly.add(plate)
    }

    const housingCount = 12
    for (let index = 0; index < housingCount; index += 1) {
      const angle = index * Math.PI * 2 / housingCount
      const housing = new THREE.Mesh(
        new THREE.BoxGeometry(index % 3 === 0 ? 1.18 : 0.72, 0.3, 0.48),
        index % 3 === 0 ? materials.armorLight : materials.panel,
      )
      housing.position.set(Math.cos(angle) * 6.3, -0.08, Math.sin(angle) * 6.3)
      housing.rotation.y = -angle
      housing.castShadow = housing.receiveShadow = true
      ringAssembly.add(housing)

      const emitter = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.16), materials.cyanDim)
      emitter.position.set(Math.cos(angle) * 5.88, -0.31, Math.sin(angle) * 5.88)
      emitter.rotation.y = -angle
      ringAssembly.add(emitter)
    }

    for (let index = 0; index < 6; index += 1) {
      const angle = index * Math.PI / 3
      const brace = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.16, 0.2), materials.inset)
      brace.position.set(Math.cos(angle) * 5.95, -0.03, Math.sin(angle) * 5.95)
      brace.rotation.y = -angle
      ringAssembly.add(brace)
    }

    this.arena.add(ringAssembly)
    this.upperAssembly = ringAssembly
  }

  createEnergyField() {
    const field = new THREE.Group()
    field.name = 'energy-field'
    field.userData.presentation = 'segmented-energy-volume'
    const shells = [
      { radiusBottom: ENERGY_CHAMBER_RADIUS - 0.48, radiusTop: ENERGY_CHAMBER_RADIUS - 1.02, opacity: 0.96, color: 0x44c4dc, seed: 0.7, count: 15 },
      { radiusBottom: 5.05, radiusTop: 4.62, opacity: 0.68, color: 0x5ccbe0, seed: 3.1, count: 11 },
    ]
    shells.forEach((definition, layerIndex) => {
      for (let index = 0; index < definition.count; index += 1) {
        const sectorSpan = 0.1 + (index % 3) * 0.035
        const theta = index * Math.PI * 2 / definition.count + (layerIndex ? 0.17 : 0)
        const material = createFieldMaterial(definition.color, definition.opacity, definition.seed + index * 0.73)
        const segment = new THREE.Mesh(
          new THREE.CylinderGeometry(definition.radiusTop, definition.radiusBottom, ENERGY_CHAMBER_HEIGHT - 0.26, 18, 12, true, theta, sectorSpan),
          material,
        )
        segment.position.y = ENERGY_CHAMBER_CENTER_Y
        segment.renderOrder = 1 + layerIndex
        segment.userData.baseRotation = 0
        segment.userData.rotationSpeed = (layerIndex ? -1 : 1) * (0.016 + (index % 4) * 0.004)
        field.add(segment)
        this.fieldMaterials.push(material)
      }
    })

    // The base has emitters, not a sealed glass cylinder: broken energy columns
    // rise from the deck and leave air between them for the glyphs to breathe.
    const emitterMaterial = physical({ color: 0x2c7586, emissive: 0x1597b6, emissiveIntensity: 0.72, metalness: 0.58, roughness: 0.22, clearcoat: 0.65 })
    for (let index = 0; index < 16; index += 1) {
      const angle = index * Math.PI * 2 / 16
      const emitter = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.36 + (index % 3) * 0.1, 10), emitterMaterial)
      emitter.position.set(Math.cos(angle) * 5.7, ENERGY_DECK_SURFACE_Y + 0.23, Math.sin(angle) * 5.7)
      emitter.userData.baseY = emitter.position.y
      emitter.userData.phase = index * 0.57
      field.add(emitter)
      this.energyBands.push(emitter)
    }

    const arcMaterial = createFieldMaterial(0x67d6e8, 0.72, 8.2)
    this.fieldMaterials.push(arcMaterial)
    for (let index = 0; index < 7; index += 1) {
      const radius = 4.3 + (index % 3) * 0.62
      const pivot = new THREE.Group()
      const arc = createRing(radius, 0.025, arcMaterial, Math.PI * (0.52 + (index % 2) * 0.16))
      pivot.position.y = 1.18 + index * 0.7
      pivot.rotation.y = index * 1.17
      arc.renderOrder = 5
      pivot.userData.baseY = pivot.position.y
      pivot.userData.phase = index * 0.9
      pivot.add(arc)
      field.add(pivot)
      this.energyBands.push(pivot)
    }

    this.arena.add(field)
    this.energyField = field
  }

  setGlyphEnergy(glyphs = []) {
    const active = glyphs.filter(glyph => glyph.state === 'CURRENT' || glyph.state === 'CORRECT').length
    this.targetEnergy = Math.min(1, active / 6)
  }

  update(time) {
    const seconds = time * 0.001
    this.energy += (this.targetEnergy - this.energy) * 0.055
    this.fieldMaterials.forEach(material => {
      material.uniforms.time.value = seconds
      material.uniforms.energy.value = this.energy
    })
    this.energyField?.children.forEach(object => {
      if (object.userData.rotationSpeed) object.rotation.y = (object.userData.baseRotation || 0) + seconds * object.userData.rotationSpeed
    })
    this.energyBands.forEach(band => {
      band.position.y = band.userData.baseY + Math.sin(seconds * 0.42 + band.userData.phase) * 0.08
    })
    if (this.upperAssembly) this.upperAssembly.rotation.y = seconds * 0.018
    if (this.lowerRotor) this.lowerRotor.rotation.y = -seconds * 0.004
  }

  snapshot() {
    return {
      assetMode: this.arena?.userData.assetMode || 'loading',
      energyField: this.arena?.userData.energyField || '',
      response: this.energy,
      target: this.targetEnergy,
    }
  }

  dispose() {
    this.destroyed = true
    this.arena?.removeFromParent()
    this.arena = undefined
    this.upperAssembly = undefined
    this.lowerRotor = undefined
    this.energyField = undefined
    this.fieldMaterials.length = 0
    this.energyBands.length = 0
  }
}
