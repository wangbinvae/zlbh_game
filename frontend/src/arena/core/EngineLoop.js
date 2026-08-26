export class EngineLoop {
  start(render) {
    this.stop()
    const frame = time => { render(time); this.frame = requestAnimationFrame(frame) }
    this.frame = requestAnimationFrame(frame)
  }

  stop() { if (this.frame) cancelAnimationFrame(this.frame); this.frame = 0 }
}
