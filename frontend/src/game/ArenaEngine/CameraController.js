export class CameraController {
  constructor(scene) { this.scene = scene }
  setView(mode) { this.scene?.setView(mode) }
  shake() { /* Reserved: visual camera shake is intentionally out of this phase. */ }
}
