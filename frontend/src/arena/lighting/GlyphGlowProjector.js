import * as THREE from 'three'
import { ENERGY_DECK_SURFACE_Y } from '../world/ArenaLayout'

const energyProfiles = {
  CURRENT: { color: 0x71ddf7, opacity: 0.68 },
  CORRECT: { color: 0x35aecb, opacity: 0.46 },
}
const energyPriorities = ['CURRENT', 'CORRECT']

function createGlowTexture() {
  const width = 128
  const height = 64
  const data = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dx = (x + 0.5 - width / 2) / (width / 2)
      const dy = (y + 0.5 - height / 2) / (height / 2)
      const distanceSquared = dx * dx + dy * dy
      const alpha = Math.max(0, 1 - distanceSquared)
      const offset = (y * width + x) * 4
      data[offset] = data[offset + 1] = data[offset + 2] = 255
      data[offset + 3] = Math.round(255 * Math.pow(alpha, 1.7))
    }
  }
  const texture = new THREE.DataTexture(data, width, height)
  texture.needsUpdate = true
  return texture
}

export class GlyphGlowProjector {
  constructor(parent, size = 6) {
    this.group = new THREE.Group()
    this.geometry = new THREE.PlaneGeometry(1, 1)
    this.texture = createGlowTexture()
    this.projectors = Array.from({ length: size }, () => {
      const material = new THREE.MeshBasicMaterial({
        map: this.texture,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthTest: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
      const mesh = new THREE.Mesh(this.geometry, material)
      mesh.rotation.x = -Math.PI / 2
      mesh.position.y = ENERGY_DECK_SURFACE_Y + 0.008
      mesh.renderOrder = 2
      mesh.userData.worldPosition = new THREE.Vector3()
      this.group.add(mesh)
      return mesh
    })
    parent.add(this.group)
  }

  update(glyphs = [], time = 0) {
    let slot = 0
    for (const state of energyPriorities) {
      for (const glyph of glyphs) {
        if (glyph.state !== state || slot >= this.projectors.length) continue
        const projector = this.projectors[slot]
        const profile = energyProfiles[state]
        glyph.mesh.getWorldPosition(projector.userData.worldPosition)
        const bounds = glyph.geometry.boundingBox
        const width = bounds ? bounds.max.x - bounds.min.x : 0.5
        projector.position.x = projector.userData.worldPosition.x
        projector.position.z = projector.userData.worldPosition.z
        projector.scale.set(Math.min(1.25, Math.max(0.55, width * 1.6)), 1.35, 1)
        projector.material.color.setHex(profile.color)
        projector.material.opacity = state === 'CURRENT'
          ? profile.opacity * (0.92 + Math.sin(time * 0.0045) * 0.08)
          : profile.opacity
        slot += 1
      }
    }
    for (let index = slot; index < this.projectors.length; index += 1) {
      this.projectors[index].material.opacity = 0
    }
    this.activeCount = slot
  }

  snapshot() { return { capacity: this.projectors.length, active: this.activeCount || 0 } }

  destroy() {
    this.group.removeFromParent()
    this.geometry.dispose()
    this.texture.dispose()
    this.projectors.forEach(projector => projector.material.dispose())
    this.projectors.length = 0
  }
}
