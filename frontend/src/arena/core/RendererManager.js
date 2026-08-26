import * as THREE from 'three'

export class RendererManager {
  mount(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(Math.max(window.devicePixelRatio || 1, 1.5), 2))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 0.87
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.shadowMap.autoUpdate = true
    return this.renderer
  }

  resize(width, height) { this.renderer.setSize(Math.max(1, width), Math.max(1, height), false) }

  destroy() { this.renderer?.dispose(); this.renderer = undefined }
}
