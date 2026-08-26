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

const app = readFileSync(new URL('../src/App.vue', import.meta.url), 'utf8')
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8')
const router = readFileSync(new URL('../src/router/index.js', import.meta.url), 'utf8')
const pageFiles = [
  'HomePage.vue',
  'EventsPage.vue',
  'EventRoomPage.vue',
  'FreeLobbyPage.vue',
  'FreeRoomPage.vue',
  'PvePage.vue',
  'ChallengePage.vue',
  'MatchPage.vue',
]

assert.match(app, /<RouterView\s*\/>/)
assert.doesNotMatch(app, /v-(?:if|else-if)="page/)
assert.doesNotMatch(main, /\.css['"]/)
assert.match(router, /createWebHashHistory\(\)/)
assert.deepEqual(
  [...router.matchAll(/name: '([^']+)'/g)].map(match => match[1]),
  ['home', 'events', 'event-room', 'free-lobby', 'free-room', 'pve', 'challenge', 'match'],
)
assert.match(app, /class="photon-field ambient-photon-field"/)
assert.match(app, /v-for="photon in ambientPhotons"/)
pageFiles.forEach(file => {
  const page = readFileSync(new URL(`../src/views/${file}`, import.meta.url), 'utf8')
  assert.match(page, /<style>/, `${file} must own its page styles`)
})

console.log('Game architecture state adapter and routed pages: ok')
