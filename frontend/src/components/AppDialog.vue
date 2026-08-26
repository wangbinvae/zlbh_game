<script>
import { useGame } from '../game/game-context'

export default {
  name: 'AppDialog',
  setup() { return useGame().dialog },
}
</script>

<template>
<Teleport to="body">
    <div v-if="actionDialog.open" class="action-dialog-layer" @click.self="actionDialog.kind === 'notice' && closeActionDialog()">
      <section ref="dialogPanel" class="action-dialog" :class="`tone-${actionDialog.tone}`" role="alertdialog" aria-modal="true" aria-labelledby="action-dialog-title" aria-describedby="action-dialog-message" tabindex="-1" @keydown.esc.stop="closeActionDialog">
        <header><span aria-hidden="true"></span><p>{{ actionDialog.kind === 'notice' ? '系统提醒' : actionDialog.kind === 'form' ? '请确认信息' : '操作确认' }}</p></header>
        <h2 id="action-dialog-title">{{ actionDialog.title }}</h2>
        <p id="action-dialog-message">{{ actionDialog.message }}</p>
        <form @submit.prevent="submitActionDialog">
          <label v-for="field in actionDialog.fields" :key="field.name" class="action-dialog-field">
            <span>{{ field.label }}</span>
            <select v-if="field.type === 'select'" v-model="field.value"><option v-for="option in field.options" :key="option.value" :value="option.value">{{ option.label }}</option></select>
            <textarea v-else-if="field.type === 'textarea'" v-model="field.value" :maxlength="field.maxlength" :placeholder="field.placeholder" rows="3"></textarea>
            <input v-else v-model="field.value" type="text" :maxlength="field.maxlength" :placeholder="field.placeholder">
          </label>
          <p class="action-dialog-error" :class="{ visible: actionDialog.error }" aria-live="polite">{{ actionDialog.error || ' ' }}</p>
          <footer><button v-if="actionDialog.showCancel" type="button" class="quiet-action" @click="closeActionDialog">{{ actionDialog.cancelLabel }}</button><button type="submit" :class="{ 'danger-action': actionDialog.tone === 'danger' }">{{ actionDialog.confirmLabel }}</button></footer>
        </form>
      </section>
    </div>
  </Teleport>
</template>

<style>
.action-dialog-layer { position: fixed; inset: 0; z-index: 9999; display: grid; place-items: center; overflow: auto; padding: var(--space-md); background: color-mix(in oklab, var(--color-night-deep) 64%, transparent); backdrop-filter: blur(12px) saturate(.82); }
.action-dialog { --dialog-accent: var(--color-warning); width: min(100%, 34rem); max-height: calc(100dvh - (var(--space-md) * 2)); overflow: auto; padding: var(--space-xl); border: var(--rule) solid color-mix(in oklab, var(--dialog-accent) 46%, var(--color-line)); border-radius: var(--radius-lg); outline: none; background: color-mix(in oklab, var(--color-surface) 88%, transparent); color: var(--color-ink); box-shadow: inset 0 1px 0 color-mix(in oklab, var(--color-ink) 10%, transparent), 0 var(--space-xl) var(--space-3xl) color-mix(in oklab, var(--color-night-deep) 78%, transparent), 0 0 var(--space-xl) color-mix(in oklab, var(--dialog-accent) 14%, transparent); backdrop-filter: blur(18px); animation: action-dialog-enter var(--dur-normal) var(--ease-out) both; }
.action-dialog.tone-danger { --dialog-accent: var(--color-danger); }.action-dialog.tone-info { --dialog-accent: var(--color-focus); }.action-dialog > header { display: flex; align-items: center; gap: var(--space-xs); color: var(--dialog-accent); }.action-dialog > header span { width: var(--space-xs); height: var(--space-xs); flex: 0 0 auto; border-radius: 50%; background: var(--dialog-accent); box-shadow: 0 0 var(--space-sm) color-mix(in oklab, var(--dialog-accent) 72%, transparent); }.action-dialog > header p { margin: 0; font: 800 var(--text-xs)/1 var(--font-mono); letter-spacing: .12em; }.action-dialog h2 { min-width: 0; margin: var(--space-md) 0 var(--space-sm); overflow-wrap: anywhere; font: 900 clamp(1.65rem, 5vw, 2.4rem)/1.05 var(--font-display); letter-spacing: -.03em; }.action-dialog > p { max-width: 60ch; margin: 0; color: var(--color-muted); line-height: 1.7; }.action-dialog form { display: grid; gap: var(--space-md); margin-top: var(--space-lg); }.action-dialog-field { display: grid; gap: var(--space-xs); }.action-dialog-field > span { color: var(--color-muted); font: 800 var(--text-xs)/1 var(--font-mono); letter-spacing: .06em; }.action-dialog-field input, .action-dialog-field select, .action-dialog-field textarea { width: 100%; min-height: 44px; border: var(--rule) solid var(--color-line); border-radius: var(--radius-sm); outline: var(--rule-strong) solid transparent; outline-offset: 1px; padding: var(--space-sm); background: color-mix(in oklab, var(--color-night-deep) 82%, transparent); color: var(--color-ink); font: inherit; }.action-dialog-field textarea { min-height: 92px; resize: vertical; line-height: 1.55; }.action-dialog-field input:hover, .action-dialog-field select:hover, .action-dialog-field textarea:hover { border-color: color-mix(in oklab, var(--color-muted) 76%, var(--color-line)); }.action-dialog-field input:focus, .action-dialog-field select:focus, .action-dialog-field textarea:focus { border-color: var(--color-focus); outline-color: var(--color-focus); box-shadow: 0 0 0 var(--space-2xs) color-mix(in oklab, var(--color-focus) 14%, transparent); }.action-dialog-error { min-height: 1lh; margin: 0; color: transparent; font-size: var(--text-sm); }.action-dialog-error.visible { color: var(--color-danger); }.action-dialog footer { display: flex; align-items: center; justify-content: flex-end; gap: var(--space-sm); }.action-dialog footer button { min-width: 7.5rem; white-space: nowrap; }
@keyframes action-dialog-enter { from { opacity: 0; transform: translate3d(0, var(--space-sm), 0); } to { opacity: 1; transform: translate3d(0, 0, 0); } }
@media (max-width: 460px) { .action-dialog { padding: var(--space-lg); }.action-dialog footer { align-items: stretch; flex-direction: column-reverse; }.action-dialog footer button { width: 100%; } }
</style>
