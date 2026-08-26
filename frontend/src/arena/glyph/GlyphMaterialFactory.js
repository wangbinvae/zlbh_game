import * as THREE from 'three'

const appearances = {
  WAITING: { face: 0x78a5b2, side: 0x1b3b47, emissive: 0x104857, intensity: 0.08, metalness: 0.78, roughness: 0.34, clearcoat: 0.62, clearcoatRoughness: 0.22, envMapIntensity: 1.02 },
  CURRENT: { face: 0x96e2ed, side: 0x286b80, emissive: 0x28c9ef, intensity: 0.72, metalness: 0.66, roughness: 0.2, clearcoat: 0.82, clearcoatRoughness: 0.13, envMapIntensity: 1.14 },
  CORRECT: { face: 0x5ab9cb, side: 0x194b5b, emissive: 0x169fbd, intensity: 0.34, metalness: 0.72, roughness: 0.26, clearcoat: 0.7, clearcoatRoughness: 0.17, envMapIntensity: 1.02 },
}

export class GlyphMaterialFactory {
  create(state = 'WAITING') {
    const face = new THREE.MeshPhysicalMaterial()
    const side = new THREE.MeshPhysicalMaterial()
    this.apply([face, side], state)
    return [face, side]
  }

  apply(materials, state) {
    const appearance = appearances[state] || appearances.WAITING
    materials[0].color.setHex(appearance.face); materials[0].emissive.setHex(appearance.emissive); materials[0].emissiveIntensity = appearance.intensity
    materials[1].color.setHex(appearance.side); materials[1].emissive.setHex(appearance.emissive); materials[1].emissiveIntensity = appearance.intensity * 0.28
    materials.forEach((material, index) => {
      material.metalness = Math.min(1, appearance.metalness + index * 0.04)
      material.roughness = appearance.roughness + index * 0.06
      material.clearcoat = appearance.clearcoat
      material.clearcoatRoughness = appearance.clearcoatRoughness + index * 0.05
      material.envMapIntensity = appearance.envMapIntensity
      material.userData.baseEmissiveIntensity = material.emissiveIntensity
    })
  }

  pulse(materials, amount) { materials.forEach(material => { material.emissiveIntensity = material.userData.baseEmissiveIntensity * (0.9 + amount * 0.2) }) }
}
