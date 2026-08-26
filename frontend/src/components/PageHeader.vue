<script>
import { useGame } from '../game/game-context'

export default {
  name: 'PageHeader',
  setup() { return useGame().header },
}
</script>

<template>
<header class="event-header">
      <strong v-if="page === 'match'" class="match-header-team team-a">{{ matchTeamAName }}</strong>
      <button v-else class="event-mark mark-button" type="button" @click="returnHome"><span class="mark-rule"></span><span>字力拔河</span></button>
      <div class="event-status" aria-live="polite"><strong>{{ pageStatusLabel }}</strong><span v-if="page === 'match'">{{ remaining }}</span></div>
      <strong v-if="page === 'match'" class="match-header-team team-b">{{ matchTeamBName }}</strong>
      <div v-else class="identity" aria-label="当前用户"><span class="identity-dot" aria-hidden="true"></span><strong>{{ employeeNo }}</strong></div>
    </header>
</template>

<style>
.event-header { position: relative; z-index: 1; display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: var(--space-md); padding-bottom: var(--space-md); border-bottom: var(--rule) solid var(--color-line); }
.event-mark, .event-status, .identity { display: flex; align-items: baseline; gap: var(--space-xs); }.event-mark { font-family: var(--font-display); font-size: var(--text-xl); font-weight: 800; letter-spacing: .04em; }.mark-rule { width: var(--space-xs); height: var(--space-xs); background: var(--color-knot); transform: rotate(45deg); }.event-status { justify-content: center; font-family: var(--font-mono); font-size: var(--text-sm); color: var(--color-muted); }.event-status strong { color: var(--color-ink); font-family: var(--font-body); }.identity { justify-content: flex-end; font-family: var(--font-mono); font-size: var(--text-xs); color: var(--color-muted); }.identity strong { color: var(--color-ink); }
.mark-button { min-height: 0; padding: 0; border: 0; border-radius: 0; background: transparent; text-align: left; }.mark-button:hover { transform: none !important; border-color: transparent !important; }.identity-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--color-success); box-shadow: 0 0 10px color-mix(in oklab, var(--color-success) 70%, transparent); }
@media (max-width: 760px) { .event-header { grid-template-columns: minmax(0, 1fr) auto; }.event-status { display: none; } }
</style>
