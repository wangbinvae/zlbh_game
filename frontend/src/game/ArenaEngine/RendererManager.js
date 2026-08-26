export class RendererManager {
  constructor(runtime) { this.runtime = runtime }
  resize() { this.runtime?.resize() }
}
