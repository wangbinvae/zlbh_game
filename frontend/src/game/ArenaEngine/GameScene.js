export class GameScene {
  constructor(runtime) { this.runtime = runtime }
  setView(mode) { this.runtime?.setView(mode) }
  dispose() { this.runtime = undefined }
}
