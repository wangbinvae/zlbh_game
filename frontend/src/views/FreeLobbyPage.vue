<script>
import { useGame } from '../game/game-context'
import PageHeader from '../components/PageHeader.vue'

export default {
  name: 'FreeLobbyPage',
  components: { PageHeader },
  setup() { return useGame().freeLobby },
}
</script>

<template>
  <PageHeader />
<section class="event-room-stage free-lobby-stage" aria-labelledby="free-lobby-title">
      <button type="button" class="page-back quiet-action" @click="returnHome"><span aria-hidden="true">←</span> 返回主界面</button>
      <div class="room-heading"><div><p class="section-kicker">自由对战 · 所有员工均可创建</p><h1 id="free-lobby-title">临时约战大厅</h1></div><div class="heading-actions"><button type="button" @click="showFreeRoomCreator = !showFreeRoomCreator">{{ showFreeRoomCreator ? '取消创建' : '创建自由对战房' }}</button></div></div>
      <div class="room-status-strip"><span>开放房间 {{ freeRooms.length }} 个</span><span>单挑与团队房并列</span><span>房主主持比赛</span><span class="room-instruction">单挑房每侧 1 人；团队房每侧 1–5 人。进入房间但不加入队伍时即为观战者。</span></div>
      <form v-if="showFreeRoomCreator" class="team-create-form free-create-form" @submit.prevent="createFreeRoom"><label for="free-room-name">房间名称</label><input id="free-room-name" v-model="freeRoomName" maxlength="18" placeholder="例如：午休键盘挑战"><select v-model="freeRoomMode" aria-label="房间模式"><option value="SOLO">单挑房 · 1 对 1</option><option value="TEAM">团队房 · 1–5 对 1–5</option></select><button type="submit">创建并进入</button></form>
      <div v-if="!freeRooms.length" class="free-empty"><strong>现在还没有自由对战房</strong><span>你可以创建第一个单挑房或团队房，然后邀请同事加入。</span><button type="button" class="primary-action" @click="showFreeRoomCreator = true">创建第一个房间</button></div>
      <div v-else class="free-room-grid"><article v-for="room in freeRooms" :key="room.id" class="free-room-card"><div class="free-room-card-head"><span>{{ room.mode === 'SOLO' ? '单挑房' : '团队房' }}</span><strong>{{ room.id }}</strong></div><h2>{{ room.name }}</h2><p>房主 {{ room.owner }} · 房内 {{ room.attendeeCount }} 人</p><div><span>A队 {{ room.teamACount }}</span><i></i><span>B队 {{ room.teamBCount }}</span></div><button type="button" @click="enterFreeRoom(room.id)">{{ room.status === 'RUNNING' ? '进入观战' : '进入房间' }}</button></article></div>
    </section>
</template>

<style>
/* Platform entry, event creation and free-room flow. */
.home-identity { display: flex; align-items: baseline; gap: 10px; width: fit-content; margin: 28px 0 0; padding: 8px 12px; border-left: 2px solid var(--color-focus); background: rgb(7 14 27 / .62); }.home-identity span { color: var(--color-muted); font-family: var(--font-mono); font-size: var(--text-xs); }.home-identity strong { font-family: var(--font-display); letter-spacing: .04em; }
.portal-secondary { position: relative; width: 100%; margin-top: 10px; background: rgb(8 14 27 / .76); }.portal-create-form { position: relative; display: grid; gap: 8px; margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--color-line); }.portal-create-form label { color: var(--color-muted); font-family: var(--font-mono); font-size: var(--text-xs); }.portal-create-form input, .free-create-form select { width: 100%; min-height: 44px; border: 1px solid var(--color-line); border-radius: var(--radius-sm); padding: 0 12px; background: rgb(5 10 19 / .88); color: var(--color-ink); }
.home-mode-grid { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-md); }.home-mode-grid article { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 7px var(--space-lg); align-items: end; padding: 20px 22px; border: 1px solid var(--color-line); background: rgb(7 14 27 / .7); }.home-mode-grid article > span { grid-column: 1 / -1; color: var(--color-focus); font-family: var(--font-mono); font-size: var(--text-xs); font-weight: 800; letter-spacing: .1em; }.home-mode-grid h2 { margin: 0; font: 800 clamp(1.25rem, 2vw, 1.75rem)/1 var(--font-display); }.home-mode-grid p { grid-column: 1; margin: 0; color: var(--color-muted); line-height: 1.55; }.home-mode-grid button { grid-column: 2; grid-row: 2 / 4; min-width: 150px; }.home-mode-grid .mode-coming { opacity: .68; }
.heading-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--space-sm); }.free-lobby-stage, .free-room-stage { padding-top: clamp(38px, 6vh, 78px); }.free-create-form { grid-template-columns: auto minmax(220px, 1fr) minmax(170px, .6fr) auto; }.free-empty { display: grid; place-items: center; gap: var(--space-sm); min-height: 300px; border: 1px dashed var(--color-line); color: var(--color-muted); text-align: center; }.free-empty strong { color: var(--color-ink); font: 800 var(--text-xl)/1 var(--font-display); }.free-empty button { margin-top: var(--space-sm); padding-inline: var(--space-xl); }
.free-room-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: var(--space-md); }.free-room-card { display: grid; gap: var(--space-md); padding: 22px; border: 1px solid var(--color-line); border-radius: 12px; background: linear-gradient(145deg, rgb(15 24 41 / .9), rgb(7 12 23 / .94)); }.free-room-card-head { display: flex; justify-content: space-between; color: var(--color-muted); font: 800 var(--text-xs)/1 var(--font-mono); }.free-room-card-head span { color: var(--color-focus); }.free-room-card h2 { margin: 0; font: 800 var(--text-xl)/1 var(--font-display); }.free-room-card p { margin: 0; color: var(--color-muted); }.free-room-card > div:not(.free-room-card-head) { display: grid; grid-template-columns: 1fr 36px 1fr; align-items: center; color: var(--color-muted); font-family: var(--font-mono); text-align: center; }.free-room-card > div i { height: 2px; background: linear-gradient(90deg, var(--color-a), var(--color-b)); }
@media (max-width: 760px) { .home-mode-grid { grid-template-columns: 1fr; }.home-mode-grid article { grid-template-columns: 1fr; }.home-mode-grid button { grid-column: 1; grid-row: auto; }.heading-actions { justify-content: flex-start; }.free-create-form { grid-template-columns: 1fr; }.free-arena .team-map { grid-template-columns: 1fr; gap: var(--space-md); }.free-room-control { order: 3; }.free-room-control .vs-emblem { display: none; }.free-member-list { min-height: 52px; } }

</style>
