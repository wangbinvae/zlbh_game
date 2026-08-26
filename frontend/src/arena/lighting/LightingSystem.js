import * as THREE from 'three'
import { GlyphGlowProjector } from './GlyphGlowProjector'

export class LightingSystem {
  create(scene) {
    const lights = new THREE.Group()
    lights.add(new THREE.HemisphereLight(0xb6dcea, 0x101820, 0.72))
    const key = new THREE.DirectionalLight(0xe7f1f5, 1.35)
    key.position.set(-6, 9, 8); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.00035; key.shadow.normalBias = 0.018
    key.shadow.camera.near = 1; key.shadow.camera.far = 32; key.shadow.camera.left = key.shadow.camera.bottom = -13; key.shadow.camera.right = key.shadow.camera.top = 13
    lights.add(key, key.target)
    const fill = new THREE.DirectionalLight(0x86aec0, 0.48); fill.position.set(5, 3, 5); lights.add(fill)
    const rearFill = new THREE.DirectionalLight(0x426c80, 0.42); rearFill.position.set(0, 5, -9); lights.add(rearFill)
    const redRim = new THREE.PointLight(0xc33d49, 1.75, 17, 2); redRim.position.set(-8, 1.5, 2); lights.add(redRim)
    const blueRim = new THREE.PointLight(0x2b7fae, 1.75, 17, 2); blueRim.position.set(8, 1.5, 2); lights.add(blueRim)
    const deckLight = new THREE.PointLight(0x62b0ce, 1, 12, 2); deckLight.position.set(0, 3.4, -4); lights.add(deckLight)
    this.glyphGlowProjector = new GlyphGlowProjector(lights, 6)
    scene.add(lights)
    this.lights = lights
  }

  update(glyphs, time) { this.glyphGlowProjector?.update(glyphs, time) }

  snapshot() { return this.glyphGlowProjector?.snapshot() || { capacity: 0, active: 0 } }

  destroy() { this.glyphGlowProjector?.destroy(); this.lights?.removeFromParent(); this.glyphGlowProjector = undefined; this.lights = undefined }
}
