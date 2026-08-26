import * as THREE from 'three'
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js'

export class GlyphObject {
  constructor(character, font, materialFactory, { depth, size }) {
    this.character = character
    this.materialFactory = materialFactory
    this.geometry = new TextGeometry(character, { font, size, depth, curveSegments: 8, bevelEnabled: true, bevelThickness: size * 0.03, bevelSize: size * 0.023, bevelSegments: 3 })
    this.geometry.computeBoundingBox(); this.geometry.center()
    this.materials = materialFactory.create()
    this.mesh = new THREE.Mesh(this.geometry, this.materials)
    this.mesh.castShadow = true
    this.mesh.receiveShadow = true
    this.position = this.mesh.position
    this.state = 'WAITING'
    this.setState(this.state)
  }

  setState(state) { this.state = state; this.materialFactory.apply(this.materials, state) }

  update(time) {
    if (this.state !== 'CURRENT') { this.mesh.scale.setScalar(1); return }
    const pulse = (Math.sin(time * 0.0045) + 1) * 0.5
    this.mesh.scale.setScalar(1.025 + pulse * 0.018)
    this.materialFactory.pulse(this.materials, pulse)
  }

  destroy() { this.geometry.dispose(); this.materials.forEach(material => material.dispose()) }
}
