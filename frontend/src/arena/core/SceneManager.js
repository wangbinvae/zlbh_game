import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

export class SceneManager {
  create(renderer) {
    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0x06111a)
    this.scene.fog = new THREE.FogExp2(0x06111a, 0.026)
    const environment = new RoomEnvironment()
    const pmrem = new THREE.PMREMGenerator(renderer)
    this.environment = pmrem.fromScene(environment, 0.04).texture
    this.scene.environment = this.environment
    this.scene.environmentIntensity = 0.66
    environment.dispose(); pmrem.dispose()
    return this.scene
  }

  destroy() { this.environment?.dispose(); this.scene?.clear(); this.scene = undefined; this.environment = undefined }
}
