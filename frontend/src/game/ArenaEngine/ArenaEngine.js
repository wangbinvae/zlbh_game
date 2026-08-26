import { ArenaEngine as ThreeArenaRuntime } from '../../arena/ArenaEngine'
import { EffectManager } from '../effects/EffectManager'
import { ArenaPlatform } from '../objects/ArenaPlatform'
import { RopeSystem } from '../objects/RopeSystem'
import { TextSystem } from '../objects/TextSystem'
import { AnimationSystem } from '../systems/AnimationSystem'
import { EventSystem } from '../systems/EventSystem'
import { MatchStateSystem } from '../systems/MatchStateSystem'
import { CameraController } from './CameraController'
import { GameScene } from './GameScene'
import { RendererManager } from './RendererManager'

// The game-facing interface. It owns lifecycle and state adaptation, while
// src/arena remains the only owner of Three.js objects and the render loop.
export class ArenaEngine {
  constructor({ runtime = new ThreeArenaRuntime() } = {}) {
    this.runtime = runtime
    this.events = new EventSystem()
    this.matchState = new MatchStateSystem()
    this.animation = new AnimationSystem()
    this.scene = new GameScene(runtime)
    this.camera = new CameraController(this.scene)
    this.renderer = new RendererManager(runtime)
    this.platform = new ArenaPlatform(runtime)
    this.rope = new RopeSystem()
    this.text = new TextSystem()
    this.effects = new EffectManager()
  }

  mount(canvas, options) {
    if (this.ready) return this.ready
    this.ready = Promise.resolve(this.runtime.mount(canvas, options))
    return this.ready
  }

  start() { this.animation.start(); this.runtime.start() }
  stop() { this.animation.stop(); this.runtime.stop() }
  resize() { this.renderer.resize() }
  setView(mode) { this.camera.setView(mode) }
  activateTestGlyph(index) { this.runtime.activateTestGlyph(index) }
  setGlyphTestPreset(preset) { this.runtime.setGlyphTestPreset(preset) }

  update(serverState) {
    const state = this.matchState.apply(serverState)
    this.rope.apply(state); this.text.apply(state)
    this.events.emit('match:state', state)
    return state
  }

  dispose() {
    this.stop(); this.effects.dispose(); this.platform.dispose(); this.scene.dispose()
    this.events.clear(); this.runtime.destroy(); this.runtime = undefined
  }
}
