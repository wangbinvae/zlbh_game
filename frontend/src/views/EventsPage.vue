<script>
import { useGame } from '../game/game-context'
import PageHeader from '../components/PageHeader.vue'

export default {
  name: 'EventsPage',
  components: { PageHeader },
  setup() { return useGame().events },
}
</script>

<template>
  <PageHeader />
<section class="event-room-stage event-hub-stage" aria-labelledby="event-hub-title">
      <button type="button" class="event-hub-back quiet-action" @click="returnHome"><span aria-hidden="true">←</span> 返回主界面</button>
      <div class="event-hub-heading">
        <h1 id="event-hub-title">活跃赛事</h1>
        <div v-if="isEventAdmin" class="event-hub-actions" aria-label="赛事管理">
          <button type="button" class="event-action-card create" :disabled="officialEvents.length >= 3" @click="openEventEditor('CREATE')"><span>＋</span><strong>创建赛事</strong><small>{{ officialEvents.length >= 3 ? '已达 3 场上限' : `还可创建 ${3 - officialEvents.length} 场` }}</small></button>
          <button type="button" class="event-action-card replace" :disabled="!selectedOfficialEvent" @click="openEventEditor('REPLACE')"><span>↻</span><strong>更换赛事</strong><small>{{ selectedOfficialEvent ? `当前：${selectedOfficialEvent.name}` : '请先选择赛事' }}</small></button>
        </div>
      </div>
      <form v-if="isEventAdmin && showEventCreator" class="event-editor-panel" @submit.prevent="submitOfficialEvent">
        <div><strong>{{ eventActionMode === 'REPLACE' ? '更换所选赛事' : '创建新赛事' }}</strong><span>{{ eventActionMode === 'REPLACE' ? `将替换：${selectedOfficialEvent?.name || '未选择'}` : `当前共 ${officialEvents.length} 场，最多 3 场` }}</span></div>
        <label for="event-name">赛事名称</label>
        <input id="event-name" v-model="eventName" maxlength="30" placeholder="例如：研发中心秋季打字赛" autofocus>
        <div class="event-editor-actions"><button type="button" class="quiet-action" @click="showEventCreator = false">取消</button><button type="submit">{{ eventActionMode === 'REPLACE' ? '确认更换' : '确认创建' }}</button></div>
      </form>
      <div class="official-event-grid">
        <article v-for="officialEvent in officialEvents" :key="officialEvent.id" class="official-event-card" :class="{ selected: officialEvent.id === selectedOfficialEvent?.id }" tabindex="0" :aria-current="officialEvent.id === selectedOfficialEvent?.id ? 'true' : undefined" :aria-label="`选择赛事：${officialEvent.name}`" @click="selectOfficialEvent(officialEvent.id)" @keydown.enter.self="selectOfficialEvent(officialEvent.id)" @keydown.space.self.prevent="selectOfficialEvent(officialEvent.id)">
          <div class="official-event-card-head"><span><i></i>官方赛事</span></div>
          <h2>{{ officialEvent.name }}</h2>
          <dl><div><dt>举办日期</dt><dd>{{ formatEventDate(officialEvent.scheduledAt || officialEvent.createdAt) }}</dd></div><div><dt>战队</dt><dd>{{ officialEvent.teamCount ?? (officialEvent.teams || tournamentTeams).length }} 支</dd></div></dl>
          <button type="button" class="portal-enter" @click.stop="enterEvent(officialEvent.id)">进入赛事大厅</button>
        </article>
      </div>
    </section>
</template>

<style>
/* 活跃赛事中心：选择卡片与管理动作分层，避免“点卡片就直接进入”的误操作。 */
.event-hub-stage { padding-top: clamp(24px, 4vh, 48px); }
.event-hub-back { display: inline-flex; align-items: center; gap: 9px; margin-bottom: clamp(24px, 4vh, 42px); padding-inline: 14px 18px; }
.event-hub-back span { color: var(--color-focus); font-family: var(--font-mono); font-size: 1.05rem; }
.event-hub-heading { display: flex; align-items: end; justify-content: space-between; gap: clamp(24px, 5vw, 72px); margin-bottom: clamp(26px, 4vw, 46px); }
.event-hub-heading h1 { min-width: 0; margin: 0; overflow-wrap: anywhere; color: var(--color-ink); font: 900 clamp(2.9rem, 5.4vw, 5.2rem)/.86 var(--font-display); letter-spacing: -.055em; text-shadow: 3px 0 rgb(46 142 245 / .2), -3px 0 rgb(239 76 68 / .18), 0 9px 0 rgb(5 10 20 / .76); }
.event-hub-actions { display: grid; grid-template-columns: repeat(2, minmax(174px, 1fr)); gap: 12px; width: min(100%, 390px); }
.event-action-card { position: relative; display: grid; grid-template-columns: 32px minmax(0, 1fr); grid-template-rows: auto auto; column-gap: 10px; min-height: 82px; padding: 15px 16px; border: 1px solid rgb(151 190 233 / .32); border-radius: 16px; background: rgb(11 19 34 / .88); color: var(--color-ink); text-align: left; box-shadow: inset 0 1px 0 rgb(255 255 255 / .07); }
.event-action-card > span { grid-row: 1 / 3; align-self: center; color: var(--color-focus); font: 500 1.65rem/1 var(--font-mono); }.event-action-card strong { align-self: end; font: 850 .98rem/1.2 var(--font-display); white-space: nowrap; }.event-action-card small { align-self: start; overflow: hidden; color: var(--color-muted); font: 700 .66rem/1.35 var(--font-mono); text-overflow: ellipsis; white-space: nowrap; }
.event-action-card.replace > span { color: var(--color-warning); }.event-action-card:hover:not(:disabled) { transform: translateY(-2px); border-color: rgb(211 229 250 / .64); }.event-action-card:disabled { opacity: .38; cursor: not-allowed; }
.event-editor-panel { display: grid; grid-template-columns: minmax(190px, .85fr) auto minmax(240px, 1.4fr) auto; align-items: center; gap: 14px; margin: -18px 0 30px; padding: 17px 18px; border: 1px solid rgb(151 190 233 / .3); border-radius: 16px; background: rgb(7 13 25 / .9); box-shadow: 0 18px 38px rgb(0 0 0 / .2); }
.event-editor-panel > div:first-child { display: grid; gap: 4px; }.event-editor-panel > div:first-child strong { font: 850 var(--text-md)/1.2 var(--font-display); }.event-editor-panel > div:first-child span, .event-editor-panel label { color: var(--color-muted); font: 700 .68rem/1.35 var(--font-mono); }.event-editor-panel input { width: 100%; min-height: 44px; border: 1px solid var(--color-line); border-radius: var(--radius-sm); outline: 2px solid transparent; outline-offset: 1px; padding: 0 12px; background: rgb(5 10 19 / .92); color: var(--color-ink); }.event-editor-panel input:focus { border-color: var(--color-focus); outline-color: var(--color-focus); box-shadow: 0 0 0 3px rgb(63 158 255 / .12); }.event-editor-actions { display: flex; gap: 8px; }.event-editor-actions button, .event-hub-back, .event-action-card strong, .portal-enter { white-space: nowrap; }
.official-event-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-lg); }
.official-event-card { position: relative; display: grid; gap: var(--space-lg); min-height: 330px; padding: clamp(24px, 3vw, 36px); border: 1px solid rgb(151 190 233 / .34); border-radius: 24px; outline: none; background: linear-gradient(145deg, rgb(20 33 55 / .94), rgb(8 14 26 / .97)); box-shadow: inset 0 1px 0 rgb(255 255 255 / .09), 0 22px 44px rgb(0 0 0 / .22); cursor: pointer; transition: transform var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out); }
.official-event-card:hover { transform: translateY(-3px); border-color: rgb(170 205 242 / .58); }.official-event-card:focus-visible { box-shadow: 0 0 0 3px rgb(63 158 255 / .24), 0 22px 44px rgb(0 0 0 / .22); }.official-event-card.selected { border-color: rgb(224 237 252 / .9); box-shadow: inset 0 1px 0 rgb(255 255 255 / .12), 0 26px 54px rgb(0 0 0 / .3), 0 0 28px rgb(61 151 255 / .11); }
.official-event-card-head { display: flex; align-items: center; justify-content: center; gap: var(--space-sm); color: var(--color-muted); font: 800 var(--text-xs)/1 var(--font-mono); }.official-event-card-head span { display: flex; align-items: center; justify-content: center; gap: 8px; color: var(--color-warning); }.official-event-card-head i { width: 8px; height: 8px; border-radius: 50%; background: var(--color-success); box-shadow: 0 0 10px color-mix(in oklab, var(--color-success) 70%, transparent); }
.official-event-card h2 { min-width: 0; margin: 0; overflow-wrap: anywhere; font: 900 clamp(1.65rem, 2.4vw, 2.6rem)/1.05 var(--font-display); letter-spacing: -.045em; text-align: center; }
.official-event-card dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-md); margin: auto 0 0; text-align: center; }.official-event-card dl div { display: grid; gap: 7px; padding-top: 13px; border-top: 1px solid var(--color-line); }.official-event-card dt { color: var(--color-muted); font: 700 .7rem/1 var(--font-mono); }.official-event-card dd { margin: 0; color: var(--color-ink); font: 800 var(--text-md)/1.2 var(--font-display); }
.official-event-card:active { transform: translateY(1px); }

</style>
