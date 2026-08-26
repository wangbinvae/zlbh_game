import { AssetManager } from './assets/AssetManager'
import { CameraManager } from './core/CameraManager'
import { EngineLoop } from './core/EngineLoop'
import { disposeObject } from './core/ResourceDisposer'
import { RendererManager } from './core/RendererManager'
import { SceneManager } from './core/SceneManager'
import { GlyphSystem } from './glyph/GlyphSystem'
import { LightingSystem } from './lighting/LightingSystem'
import { PostProcessing } from './postprocessing/PostProcessing'
import { ArenaScene } from './world/ArenaScene'

export const ARENA_TEXT_SAMPLES = Object.freeze({
  20: '团队协作让每一次输入成为向前推进的力量。',
  25: '团队协作让每一次输入，成为全队向前稳定推进的力量。',
  30: '团队协作让每一次准确输入，都成为全队向前稳定推进的强大力量。',
  none: '',
})

export class ArenaEngine {
  mount(canvas, { testText = ARENA_TEXT_SAMPLES[20], arenaAssets = {} } = {}) {
    if (this.canvas) return
    this.canvas = canvas
    this.renderer = new RendererManager(); const renderer = this.renderer.mount(canvas)
    this.sceneManager = new SceneManager(); const scene = this.sceneManager.create(renderer)
    this.cameraManager = new CameraManager(); const camera = this.cameraManager.create()
    this.assetManager = new AssetManager()
    const defaultArenaAssets = {
      arenaBase: { type: 'glb', url: '/assets/arena/sci-fi_platform_copied.glb' },
    }
    this.arenaScene = new ArenaScene(this.assetManager); const arenaReady = this.arenaScene.mount(scene, { ...defaultArenaAssets, ...arenaAssets })
    this.lighting = new LightingSystem(); this.lighting.create(scene)
    this.postProcessing = new PostProcessing(); this.postProcessing.create(renderer, scene, camera)
    this.glyphSystem = new GlyphSystem(scene)
    this.loop = new EngineLoop(); this.resize()
    this.ready = Promise.all([arenaReady, this.glyphSystem.loadTestTrack(testText)]).then(() => {
      const selectedPlatform = this.arenaScene.arena?.userData.assetMode === 'selected-platform'
      this.cameraManager.setProfile(selectedPlatform ? 'platform' : 'default')
      this.glyphSystem.group.position.y = selectedPlatform ? -1.65 : 0
      this.syncGlyphEnergy(performance.now()); this.updateGlyphDebug()
    })
    return this.ready
  }

  setView(mode) { this.cameraManager?.setMode(mode) }

  start() {
    if (this.running || !this.loop) return
    this.running = true
    this.loop.start(time => this.update(time))
  }

  stop() { this.running = false; this.loop?.stop() }

  update(time) {
    this.arenaScene?.update(time)
    this.glyphSystem?.update(time)
    this.syncGlyphEnergy(time)
    this.postProcessing?.render()
  }

  activateTestGlyph(index) { this.glyphSystem?.activateTestGlyph(index); this.syncGlyphEnergy(performance.now()); this.updateGlyphDebug() }

  setGlyphTestPreset(preset) { this.glyphSystem?.setTestPreset(preset); this.syncGlyphEnergy(performance.now()); this.updateGlyphDebug() }

  syncGlyphEnergy(time) {
    const glyphs = this.glyphSystem?.energyTargets() || []
    this.lighting?.update(glyphs, time)
    this.arenaScene?.setGlyphEnergy(glyphs)
  }

  resize() {
    if (!this.canvas) return
    const { width, height } = this.canvas.getBoundingClientRect()
    this.renderer.resize(width, height)
    this.cameraManager.resize(width, height)
    this.postProcessing.resize(width, height)
  }

  destroy() {
    this.stop(); this.postProcessing?.destroy(); this.lighting?.destroy()
    this.glyphSystem?.destroy(); disposeObject(this.arenaScene?.arena); this.arenaScene?.dispose(); this.assetManager?.dispose(); this.sceneManager?.destroy(); this.renderer?.destroy()
    this.canvas = undefined
  }

  updateGlyphDebug() {
    if (!this.canvas) return
    const glyphs = this.glyphSystem.snapshot()
    const energy = this.lighting.snapshot()
    const arena = this.arenaScene.snapshot()
    this.canvas.dataset.glyphCount = String(glyphs.count)
    this.canvas.dataset.glyphStates = glyphs.states.join('|')
    this.canvas.dataset.glyphEnergy = `${energy.active}/${energy.capacity}`
    this.canvas.dataset.arenaStructure = this.arenaScene?.arena?.userData.structure || ''
    this.canvas.dataset.arenaAssetMode = arena.assetMode
    this.canvas.dataset.energyFieldStyle = arena.energyField
    this.canvas.dataset.energyFieldTarget = arena.target.toFixed(3)
    if (glyphs.layout) {
      this.canvas.dataset.glyphText = glyphs.layout.text
      this.canvas.dataset.glyphFontSize = glyphs.layout.fontSize.toFixed(3)
      this.canvas.dataset.glyphSpacing = glyphs.layout.spacing.toFixed(3)
      this.canvas.dataset.glyphSpan = glyphs.layout.span.toFixed(3)
    }
  }
}
