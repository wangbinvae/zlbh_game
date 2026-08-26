import assert from 'node:assert/strict'
import {
  GLYPH_FONT_SIZE_MAX,
  GLYPH_FONT_SIZE_MIN,
  GLYPH_LAYOUT_RADIUS,
  GLYPH_LETTER_SPACING_MAX,
  GLYPH_LETTER_SPACING_MIN,
  glyphLayoutFor,
} from '../src/arena/world/ArenaLayout.js'
import { AssetManager } from '../src/arena/assets/AssetManager.js'

const layouts = [20, 25, 30].map(glyphLayoutFor)

layouts.forEach((layout, index) => {
  assert.equal(layout.count, [20, 25, 30][index])
  assert.ok(layout.span <= GLYPH_LAYOUT_RADIUS * 2)
  assert.ok(layout.fontSize >= GLYPH_FONT_SIZE_MIN && layout.fontSize <= GLYPH_FONT_SIZE_MAX)
  assert.ok(layout.spacing >= GLYPH_LETTER_SPACING_MIN && layout.spacing <= GLYPH_LETTER_SPACING_MAX)
})
assert.ok(layouts[0].fontSize > layouts[1].fontSize && layouts[1].fontSize > layouts[2].fontSize)
assert.equal(glyphLayoutFor(0).count, 0)

const assets = new AssetManager()
assert.deepEqual(await assets.loadBundle({}), {})
assert.deepEqual(assets.snapshot(), { cached: 0, loaded: 0 })
await assert.rejects(assets.load('unsupported', '/asset.bin'), /Unsupported arena asset type/)
assets.dispose()

console.log(layouts.map(({ count, fontSize, spacing, span }) => ({ count, fontSize, spacing, span })))
