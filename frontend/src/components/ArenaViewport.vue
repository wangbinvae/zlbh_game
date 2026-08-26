<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ARENA_TEXT_SAMPLES } from '../arena/ArenaEngine'
import { ArenaEngine } from '../game/ArenaEngine'

const props = defineProps({
  cameraMode: { type: String, default: 'overview' },
  matchState: { type: Object, default: () => ({}) },
})
const captureParams = import.meta.env.DEV ? new URLSearchParams(window.location.search) : null
const captureCamera = captureParams?.get('arenaCamera')
const capturePreset = captureParams?.get('glyphPreset')
const captureSample = captureParams?.get('glyphSample')
const captureText = Object.prototype.hasOwnProperty.call(ARENA_TEXT_SAMPLES, captureSample)
  ? ARENA_TEXT_SAMPLES[captureSample]
  : ARENA_TEXT_SAMPLES[20]
const captureMode = import.meta.env.DEV && captureParams?.get('arenaCapture') === '1'
const canvas = ref(null)
const glyphReady = ref(false)
const showDebugControls = import.meta.env.DEV && !captureMode
let engine
let observer
let active = true

onMounted(() => {
  engine = new ArenaEngine()
  engine.mount(canvas.value, { testText: captureText }).then(() => {
    if (!active) return
    glyphReady.value = true
    if (capturePreset) engine.setGlyphTestPreset(capturePreset)
  })
  engine.setView(captureCamera || props.cameraMode)
  engine.update(props.matchState)
  engine.start()
  observer = new ResizeObserver(() => engine?.resize())
  observer.observe(canvas.value)
})

watch(() => props.cameraMode, mode => { if (!captureCamera) engine?.setView(mode) })
watch(() => props.matchState, state => engine?.update(state), { deep: false })

function setGlyphPreset(preset) { engine?.setGlyphTestPreset(preset) }

onBeforeUnmount(() => { active = false; observer?.disconnect(); engine?.dispose() })
</script>

<template>
  <Teleport to="body" :disabled="!captureMode">
    <canvas ref="canvas" class="arena-stage-webgl" :class="{ 'arena-stage-capture': captureMode }" aria-label="Three.js 未来竞技场"></canvas>
  </Teleport>
  <div v-if="showDebugControls" class="arena-debug-controls" aria-label="Glyph视觉验收状态">
    <button type="button" :disabled="!glyphReady" @click="setGlyphPreset('waiting')">全部待机</button>
    <button type="button" :disabled="!glyphReady" @click="setGlyphPreset('current')">首字激活</button>
    <button type="button" :disabled="!glyphReady" @click="setGlyphPreset('correct')">连续三字</button>
  </div>
</template>

<style scoped>
.arena-debug-controls { position: absolute; z-index: 9; right: 10px; bottom: 10px; display: flex; gap: 5px; }
.arena-debug-controls button { padding: 5px 7px; border: 1px solid rgb(120 188 210 / .5); border-radius: 3px; color: #c9e2ea; background: rgb(4 12 18 / .86); font-size: 11px; }
.arena-debug-controls button:active { transform: translateY(1px); }
.arena-debug-controls button:disabled { opacity: .5; }
.arena-stage-capture { position: fixed; inset: 0; z-index: 1000; width: 100vw !important; height: 100dvh !important; background: #02060b; }
</style>
