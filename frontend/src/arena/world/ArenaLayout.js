export const ARENA_PLATFORM_RADIUS = 8.8
export const ENERGY_CHAMBER_RADIUS = 6.8
export const ENERGY_CHAMBER_BOTTOM_Y = 0.5
export const ENERGY_CHAMBER_TOP_Y = 6.1
export const ENERGY_CHAMBER_CENTER_Y = (ENERGY_CHAMBER_BOTTOM_Y + ENERGY_CHAMBER_TOP_Y) / 2
export const ENERGY_CHAMBER_HEIGHT = ENERGY_CHAMBER_TOP_Y - ENERGY_CHAMBER_BOTTOM_Y
export const ENERGY_DECK_SURFACE_Y = 0.5

export const GLYPH_MAX_CHARS = 30
// Keep the full 30-character sentence inside the usable EnergyField aperture.
// The visual footprint includes the glyph width, not only its center-to-center span.
export const GLYPH_LAYOUT_RADIUS = 4.75
export const GLYPH_FONT_SIZE_MIN = 0.31
export const GLYPH_FONT_SIZE_MAX = 0.62
export const GLYPH_LETTER_SPACING_MIN = 0.325
export const GLYPH_LETTER_SPACING_MAX = 0.74
export const GLYPH_ARC_DEPTH = 0.32
export const GLYPH_TRACK_CENTER_X = 0
export const GLYPH_TRACK_CENTER_Z = 0
export const GLYPH_HOVER_HEIGHT = ENERGY_CHAMBER_CENTER_Y

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

export function glyphLayoutFor(length) {
  const count = clamp(length, 0, GLYPH_MAX_CHARS)
  const spacing = count <= 1
    ? GLYPH_LETTER_SPACING_MAX
    : clamp((GLYPH_LAYOUT_RADIUS * 2) / (count - 1), GLYPH_LETTER_SPACING_MIN, GLYPH_LETTER_SPACING_MAX)
  const density = (spacing - GLYPH_LETTER_SPACING_MIN) / (GLYPH_LETTER_SPACING_MAX - GLYPH_LETTER_SPACING_MIN)
  const fontSize = GLYPH_FONT_SIZE_MIN + (GLYPH_FONT_SIZE_MAX - GLYPH_FONT_SIZE_MIN) * density
  return {
    count,
    spacing,
    fontSize,
    depth: fontSize * 0.38,
    span: spacing * Math.max(0, count - 1),
  }
}
