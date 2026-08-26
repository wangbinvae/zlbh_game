import * as THREE from 'three'

const views = {
  participant: { position: [0, 5.4, 19], target: [0, 2.7, 0] },
  overview: { position: [0, 5.6, 22], target: [0, 3.25, 0] },
  focus: { position: [7.2, 5.2, 17], target: [0, 2.8, 0] },
  field: { position: [0, 3.9, 14.5], target: [0, 3.25, 0] },
}

const platformViews = {
  participant: { position: [0, 4.2, 19], target: [0, 1.1, 0] },
  overview: { position: [0, 4.4, 22], target: [0, 1.2, 0] },
  focus: { position: [7.2, 4.3, 17], target: [0, 1.1, 0] },
  field: { position: [0, 3.6, 14.5], target: [0, 1.15, 0] },
}

export class CameraManager {
  create() {
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100)
    this.setMode('overview')
    return this.camera
  }

  setMode(mode = 'overview') {
    this.mode = mode
    const activeViews = this.profile === 'platform' ? platformViews : views
    const view = activeViews[mode] || activeViews.overview
    this.camera.position.set(...view.position)
    this.camera.lookAt(...view.target)
  }

  setProfile(profile = 'default') { this.profile = profile; this.setMode(this.mode) }

  resize(width, height) {
    this.camera.aspect = Math.max(1, width) / Math.max(1, height)
    this.camera.updateProjectionMatrix()
  }
}
