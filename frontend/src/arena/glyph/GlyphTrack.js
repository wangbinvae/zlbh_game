import * as THREE from 'three'
import { GlyphObject } from './GlyphObject'
import {
  GLYPH_ARC_DEPTH,
  GLYPH_HOVER_HEIGHT,
  GLYPH_LAYOUT_RADIUS,
  GLYPH_TRACK_CENTER_X,
  GLYPH_TRACK_CENTER_Z,
  glyphLayoutFor,
} from '../world/ArenaLayout'

export class GlyphTrack {
  constructor(text, font, materialFactory) {
    this.group = new THREE.Group()
    this.text = text
    this.layout = glyphLayoutFor([...text].length)
    this.glyphs = [...text].map(character => new GlyphObject(character, font, materialFactory, {
      depth: this.layout.depth,
      size: this.layout.fontSize,
    }))
    this.glyphs.forEach((glyph, index) => {
      const offset = index - (this.glyphs.length - 1) / 2
      const x = offset * this.layout.spacing
      const normalizedX = x / GLYPH_LAYOUT_RADIUS
      const z = -normalizedX * normalizedX * GLYPH_ARC_DEPTH
      glyph.position.set(GLYPH_TRACK_CENTER_X + x, GLYPH_HOVER_HEIGHT, GLYPH_TRACK_CENTER_Z + z)
      glyph.mesh.rotation.set(-0.035, normalizedX * -0.055, 0)
      this.group.add(glyph.mesh)
    })
    this.setCurrent(0)
  }

  setState(index, state) { this.glyphs[index]?.setState(state) }

  setCurrent(index) {
    this.glyphs.forEach(glyph => { if (glyph.state === 'CURRENT') glyph.setState('WAITING') })
    this.setState(index, 'CURRENT')
  }

  activate(index) {
    this.setState(index, 'CORRECT')
    if (index + 1 < this.glyphs.length) this.setCurrent(index + 1)
  }

  setPreset(preset) {
    this.glyphs.forEach(glyph => glyph.setState('WAITING'))
    if (preset === 'current') this.setCurrent(0)
    if (preset === 'correct') this.glyphs.slice(0, 3).forEach(glyph => glyph.setState('CORRECT'))
    if (preset === 'mixed') {
      this.glyphs.slice(0, 3).forEach(glyph => glyph.setState('CORRECT'))
      this.setCurrent(3)
    }
  }

  update(time) { this.group.position.y = Math.sin(time * 0.0008) * 0.035; this.glyphs.forEach(glyph => glyph.update(time)) }

  states() { return this.glyphs.map(glyph => glyph.state) }

  snapshot() { return { text: this.text, ...this.layout } }

  destroy() { this.glyphs.forEach(glyph => glyph.destroy()); this.group.removeFromParent() }
}
