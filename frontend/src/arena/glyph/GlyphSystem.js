import * as THREE from 'three'
import { ArenaFontLoader } from '../assets/ArenaFontLoader'
import { GlyphMaterialFactory } from './GlyphMaterialFactory'
import { GlyphTrack } from './GlyphTrack'

export class GlyphSystem {
  constructor(scene) {
    this.scene = scene
    this.group = new THREE.Group()
    this.fontLoader = new ArenaFontLoader()
    this.materialFactory = new GlyphMaterialFactory()
    scene.add(this.group)
  }

  async loadTestTrack(text) {
    const font = await this.fontLoader.load()
    if (this.destroyed) return
    this.track?.destroy()
    this.track = new GlyphTrack(text, font, this.materialFactory)
    this.group.add(this.track.group)
  }

  activateTestGlyph(index) { this.track?.activate(index) }

  setTestPreset(preset) { this.track?.setPreset(preset) }

  update(time) { this.track?.update(time) }

  energyTargets() { return this.track?.glyphs || [] }

  snapshot() {
    return {
      count: this.track?.glyphs.length || 0,
      states: this.track?.states() || [],
      layout: this.track?.snapshot(),
    }
  }

  destroy() { this.destroyed = true; this.track?.destroy(); this.group.removeFromParent() }
}
