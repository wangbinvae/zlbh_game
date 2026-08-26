import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { MatchStateSystem } from '../src/game/systems/MatchStateSystem.js'

const system = new MatchStateSystem()
const source = { phase: 'REGULAR', ropePosition: 42, scoreDifference: 8, players: [{ id: 'a1', score: 12, hasError: false }] }
const state = system.apply(source)
assert.equal(state.ropePosition, 42)
assert.equal(state.scoreDifference, 8)
assert.equal(state.players[0].score, 12)
assert.ok(Object.isFrozen(state))
assert.ok(Object.isFrozen(state.players[0]))
assert.equal(source.players[0].score, 12)
const viewport = readFileSync(new URL('../src/components/ArenaViewport.vue', import.meta.url), 'utf8')
assert.match(viewport, /engine\?\.dispose\(\)/)
assert.doesNotMatch(viewport, /engine\?\.destroy\(\)/)
console.log('Game architecture state adapter: ok')
