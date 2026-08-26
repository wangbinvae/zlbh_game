<script>
import { useGame } from '../game/game-context'
import PageHeader from '../components/PageHeader.vue'

export default {
  name: 'EventRoomPage',
  components: { PageHeader },
  setup() { return useGame().eventRoom },
}
</script>

<template>
  <PageHeader />
<section class="event-room-stage" aria-labelledby="room-title">
      <button type="button" class="page-back quiet-action" @click="openEventHub"><span aria-hidden="true">←</span> 返回活跃赛事</button>
      <div class="room-heading"><div><h1 id="room-title">{{ eventState.name }}</h1></div></div>
      <div class="room-status-strip"><span>在线 {{ eventState.onlineCount }} / 500 人</span><span>已全员准备 {{ readyTeams.length }} 支</span><span>{{ eventStatusLabel }}</span><span v-if="myTournamentTeam">我的战队：{{ myTournamentTeam.name }}</span><span v-else>你尚未加入战队</span><span class="room-instruction">{{ eventState.rosterFrozen ? '晋级阵容已冻结：不再新增成员；离线席位保留，同工号重连自动归队。' : eventState.locked ? '对阵已锁定：队长不可退出；每名在线队员需独立准备。' : myTournamentTeam ? '在队伍管理中完成个人准备，整队全员准备后即可参赛。' : '先在队伍管理中加入或创建战队；战队身份与观战互不冲突。' }}</span></div>
      <nav class="event-room-tabs" role="tablist" aria-label="赛事大厅页面"><button v-for="tab in [{ id: 'preview', label: '下一场对战' }, { id: 'bracket', label: '比赛树' }, { id: 'teams', label: '队伍管理' }]" :key="tab.id" type="button" role="tab" :aria-selected="eventRoomTab === tab.id" :class="{ active: eventRoomTab === tab.id }" @click="eventRoomTab = tab.id">{{ tab.label }}</button></nav>

      <section v-show="eventRoomTab === 'preview'" class="arena-preview" aria-label="下一场对战预览">
        <div class="preview-copy"><p class="preview-title">下一场对战预览</p><span>{{ previewMatch ? `${previewRoundLabel} · 双方全员准备后由管理员开始` : '等待管理员发布对阵' }}</span></div>
        <div class="team-map" aria-label="下一场对战双方席位">
          <article class="team-bank team-bank-a selected"><div class="team-bank-head"><span>{{ arenaA.name }}</span><strong>{{ arenaA.members.length }}<small>/ 5</small></strong></div><div class="seat-row named-seats"><span v-for="seat in 5" :key="`arena-a-${seat}`" class="seat-place"><span class="seat" :class="{ occupied: memberAt(arenaA.members, seat), ready: memberAt(arenaA.members, seat)?.ready, mine: arenaA.id === myTournamentTeamId && memberAt(arenaA.members, seat)?.id === eventState.me?.sessionId, 'mine-ready': arenaA.id === myTournamentTeamId && memberAt(arenaA.members, seat)?.id === eventState.me?.sessionId && memberAt(arenaA.members, seat)?.ready, offline: memberAt(arenaA.members, seat) && !memberAt(arenaA.members, seat)?.online }"><i></i></span><small><span v-if="memberAt(arenaA.members, seat)?.captain" class="captain-crown" aria-label="队长" title="队长">♛</span>{{ memberLabel(memberAt(arenaA.members, seat)) }}</small></span></div><div v-if="arenaA.id === myTournamentTeamId" class="preview-ready-actions"><button type="button" class="ready-action" @click="toggleReady">{{ isMyTournamentMemberReady ? '取消准备' : '准备' }}</button></div><p v-else class="team-ready-summary">{{ arenaA.ready ? '全员已准备' : `已准备 ${arenaA.readyCount || 0} 人` }}</p></article>
          <div class="lobby-divider"><span class="preview-round-label">{{ previewRoundLabel }}</span><strong class="vs-emblem"><span>VS</span></strong><button v-if="isEventAdmin && previewMatch && previewMatch.status === 'PENDING'" type="button" class="primary-action preview-start" :disabled="!previewTeamsReady || !previewRound?.published" :title="!previewRound?.published ? '请先发布本轮赛程' : !previewTeamsReady ? '双方仍有在线成员未准备' : ''" @click="startBracketMatch(previewMatch.id)">开始本场</button><button type="button" class="spectator-button" :class="{ active: isSpectating }" :aria-pressed="isSpectating" @click="openSpectator">{{ isSpectating ? '取消观战' : '进入观战席' }} <b>{{ eventState.spectatorCount }}人</b></button></div>
          <article class="team-bank team-bank-b selected"><div class="team-bank-head"><span>{{ arenaB.name }}</span><strong>{{ arenaB.members.length }}<small>/ 5</small></strong></div><div class="seat-row named-seats"><span v-for="seat in 5" :key="`arena-b-${seat}`" class="seat-place"><span class="seat" :class="{ occupied: memberAt(arenaB.members, seat), ready: memberAt(arenaB.members, seat)?.ready, mine: arenaB.id === myTournamentTeamId && memberAt(arenaB.members, seat)?.id === eventState.me?.sessionId, 'mine-ready': arenaB.id === myTournamentTeamId && memberAt(arenaB.members, seat)?.id === eventState.me?.sessionId && memberAt(arenaB.members, seat)?.ready, offline: memberAt(arenaB.members, seat) && !memberAt(arenaB.members, seat)?.online }"><i></i></span><small><span v-if="memberAt(arenaB.members, seat)?.captain" class="captain-crown" aria-label="队长" title="队长">♛</span>{{ memberLabel(memberAt(arenaB.members, seat)) }}</small></span></div><div v-if="arenaB.id === myTournamentTeamId" class="preview-ready-actions"><button type="button" class="ready-action" @click="toggleReady">{{ isMyTournamentMemberReady ? '取消准备' : '准备' }}</button></div><p v-else class="team-ready-summary">{{ arenaB.ready ? '全员已准备' : `已准备 ${arenaB.readyCount || 0} 人` }}</p></article>
        </div>
      </section>

      <section v-show="eventRoomTab === 'bracket'" class="bracket-section" aria-labelledby="bracket-title">
        <div class="bracket-head"><div><h2 id="bracket-title">比赛树</h2><p>{{ currentEventRound ? `当前第 ${currentEventRound.number} 轮 · ${roundStageLabel(currentEventRound.number)}` : '锁定战队后生成完整晋级路径' }}</p></div><div v-if="isEventAdmin" class="bracket-admin-actions"><button v-if="!eventState.locked" type="button" @click="generateBracket">锁定战队并生成比赛树</button><button v-else-if="currentEventRound && !currentEventRound.published" type="button" class="ready-action" @click="publishRound">确认并发布本轮</button><button v-if="eventState.locked && eventState.status === 'BRACKET_DRAFT'" type="button" class="quiet-action" @click="unlockEvent">解除锁定</button></div></div>
        <p v-if="!currentEventRound" class="bracket-empty">当前还没有比赛树。管理员锁定战队后，偶数队全部两两对战；奇数队每轮纯随机产生一支轮空队。</p>
        <div v-else class="tournament-tree" aria-label="左右向冠军席汇合的比赛树">
          <div class="tree-wing tree-wing-left"><section v-for="round in bracketTreeRounds" :key="`left-${round.number}`" class="tree-round-column"><h3>{{ round.label }}</h3><article v-for="item in round.left" :key="item.id" class="tree-match" :class="[item.kind, item.match ? `status-${item.match.status.toLowerCase()}` : 'status-complete']"><template v-if="item.kind === 'match'"><span :class="{ advanced: item.match.winnerTeamId === item.match.teamAId }">{{ bracketTeam(item.match.teamAId).name }}</span><b>{{ item.match.status === 'COMPLETE' ? `${item.match.teamAScore} : ${item.match.teamBScore}` : 'VS' }}</b><span :class="{ advanced: item.match.winnerTeamId === item.match.teamBId }">{{ bracketTeam(item.match.teamBId).name }}</span></template><template v-else><span class="advanced">{{ bracketTeam(item.teamId).name }}</span><b>轮空晋级</b></template></article></section></div>
          <section class="tree-champion"><span>{{ eventState.championTeamId ? '本届冠军' : '冠军席' }}</span><template v-if="bracketFinalRound?.matches?.[0]"><article class="tree-match final-match" :class="`status-${bracketFinalRound.matches[0].status.toLowerCase()}`"><span :class="{ advanced: bracketFinalRound.matches[0].winnerTeamId === bracketFinalRound.matches[0].teamAId }">{{ bracketTeam(bracketFinalRound.matches[0].teamAId).name }}</span><b>{{ bracketFinalRound.matches[0].status === 'COMPLETE' ? `${bracketFinalRound.matches[0].teamAScore} : ${bracketFinalRound.matches[0].teamBScore}` : 'VS' }}</b><span :class="{ advanced: bracketFinalRound.matches[0].winnerTeamId === bracketFinalRound.matches[0].teamBId }">{{ bracketTeam(bracketFinalRound.matches[0].teamBId).name }}</span></article></template><strong>{{ eventState.championTeamId ? bracketTeam(eventState.championTeamId).name : '待决出' }}</strong></section>
          <div class="tree-wing tree-wing-right"><section v-for="round in [...bracketTreeRounds].reverse()" :key="`right-${round.number}`" class="tree-round-column"><h3>{{ round.label }}</h3><article v-for="item in round.right" :key="item.id" class="tree-match" :class="[item.kind, item.match ? `status-${item.match.status.toLowerCase()}` : 'status-complete']"><template v-if="item.kind === 'match'"><span :class="{ advanced: item.match.winnerTeamId === item.match.teamAId }">{{ bracketTeam(item.match.teamAId).name }}</span><b>{{ item.match.status === 'COMPLETE' ? `${item.match.teamAScore} : ${item.match.teamBScore}` : 'VS' }}</b><span :class="{ advanced: item.match.winnerTeamId === item.match.teamBId }">{{ bracketTeam(item.match.teamBId).name }}</span></template><template v-else><span class="advanced">{{ bracketTeam(item.teamId).name }}</span><b>轮空晋级</b></template></article></section></div>
        </div>
        <form v-if="isEventAdmin && currentEventRound && !currentEventRound.published && currentRoundMatches.length > 1" class="bracket-adjust-form" @submit.prevent="swapBracketTeams"><label>调整对阵（留痕）</label><select v-model="bracketSwap.firstTeamId"><option value="">选择第一队</option><option v-for="team in tournamentTeams" :key="`swap-a-${team.id}`" :value="team.id">{{ team.name }}</option></select><select v-model="bracketSwap.secondTeamId"><option value="">选择第二队</option><option v-for="team in tournamentTeams" :key="`swap-b-${team.id}`" :value="team.id">{{ team.name }}</option></select><input v-model="bracketSwap.reason" maxlength="60" placeholder="填写调整原因"><button type="submit">交换位置</button></form>
      </section>

      <section v-show="eventRoomTab === 'teams'" class="roster-section" aria-labelledby="roster-title"><div class="roster-head"><div><h2 id="roster-title">全部战队</h2><p>加入、离队和个人准备均在这里完成</p></div><button type="button" :disabled="eventState.locked || Boolean(myTournamentTeam)" @click="showTeamCreator = !showTeamCreator">创建新战队</button></div>
        <form v-if="showTeamCreator" class="team-create-form" @submit.prevent="createTournamentTeam"><label for="team-name">战队名称</label><input id="team-name" v-model="teamName" maxlength="14" placeholder="例如：产品冲锋队"><button type="submit">确认创建</button></form>
        <div v-if="!tournamentTeams.length" class="roster-empty"><strong>还没有战队</strong><span>创建第一支战队，邀请同事加入。</span></div>
        <div v-else class="roster-grid"><article v-for="team in orderedTournamentTeams" :key="team.id" class="roster-team" :class="[{ mine: team.id === myTournamentTeamId, queued: team.ready }]"><div class="roster-team-head"><div><span class="team-swatch"></span><h3>{{ team.name }}</h3></div><strong>{{ team.members.length }} / 5</strong></div><p class="captain-line"><span><b class="captain-crown" aria-hidden="true">♛</b> 队长：{{ team.captain }}</span><span v-if="team.ready">全员已准备</span><span v-else>已准备 {{ team.readyCount || 0 }} 人</span></p><div class="seat-row named-seats roster-seats"><span v-for="seat in 5" :key="`roster-${team.id}-${seat}`" class="seat-place"><span class="seat" :class="{ occupied: memberAt(team.members, seat), ready: memberAt(team.members, seat)?.ready, mine: memberAt(team.members, seat)?.id === eventState.me?.sessionId, 'mine-ready': memberAt(team.members, seat)?.id === eventState.me?.sessionId && memberAt(team.members, seat)?.ready, offline: memberAt(team.members, seat) && !memberAt(team.members, seat)?.online }"><i></i></span><small><span v-if="memberAt(team.members, seat)?.captain" class="captain-crown" aria-label="队长" title="队长">♛</span>{{ memberLabel(memberAt(team.members, seat)) }}</small></span></div><div class="roster-actions"><template v-if="team.id === myTournamentTeamId"><button type="button" :disabled="eventState.locked && isMyCaptain" :title="eventState.locked && isMyCaptain ? '对阵已锁定，队长不能退出' : ''" @click="leaveTournamentTeam()">离队</button><button type="button" class="ready-action" @click="toggleReady">{{ isMyTournamentMemberReady ? '取消准备' : '准备' }}</button><button v-if="isMyCaptain" type="button" @click="renameTournamentTeam">改名</button><button v-if="isMyCaptain && !eventState.locked" type="button" class="danger-action" @click="dissolveTournamentTeam">解散</button></template><button v-else type="button" :disabled="eventState.rosterFrozen || team.members.length >= 5 || Boolean(myTournamentTeam)" @click="joinTournamentTeam(team.id)">加入队伍</button></div></article></div>
      </section>
    </section>
</template>

<style>
/* Server-backed tournament controls reuse the existing event-room visual system. */
.bracket-section { display: grid; gap: var(--space-lg); padding: var(--space-xl) 0; border-block: 1px solid color-mix(in oklab, var(--color-line) 72%, transparent); }
.bracket-head { display: flex; justify-content: space-between; gap: var(--space-lg); align-items: end; }
.bracket-head h2 { margin: 0; font: 800 clamp(1.45rem, 2.2vw, 2.15rem)/1 var(--font-display); }
.bracket-admin-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--space-sm); }
.bracket-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: var(--space-sm); }
.bracket-match { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); gap: var(--space-sm); align-items: center; min-height: 76px; padding: var(--space-md); border: 1px solid color-mix(in oklab, var(--color-line) 76%, transparent); background: color-mix(in oklab, var(--color-surface) 74%, transparent); }
.bracket-match > span { overflow: hidden; color: var(--color-ink); font-weight: 800; text-overflow: ellipsis; white-space: nowrap; }
.bracket-match > span:last-of-type { text-align: right; }
.bracket-match > strong { color: var(--color-muted); font-family: var(--font-mono); }
.bracket-match > button, .bracket-match > em { grid-column: 1 / -1; justify-self: center; }
.bracket-match > em { color: var(--color-success); font: 700 var(--text-xs)/1.3 var(--font-mono); font-style: normal; }
.bracket-match.status-running { border-color: var(--color-focus); box-shadow: inset 3px 0 0 var(--color-focus); }
.bracket-match.status-complete, .bracket-match.bye { background: color-mix(in oklab, var(--color-success) 9%, var(--color-surface)); }
.bracket-empty, .roster-empty { display: grid; place-items: center; gap: var(--space-xs); min-height: 110px; margin: 0; border: 1px dashed color-mix(in oklab, var(--color-line) 78%, transparent); color: var(--color-muted); text-align: center; }
.bracket-adjust-form { display: grid; grid-template-columns: auto minmax(130px, 1fr) minmax(130px, 1fr) minmax(180px, 1.3fr) auto; gap: var(--space-sm); align-items: center; }
.bracket-adjust-form label { color: var(--color-muted); font: 700 var(--text-xs)/1 var(--font-mono); }
.bracket-adjust-form select, .bracket-adjust-form input { min-height: 40px; border: 1px solid var(--color-line); border-radius: 4px; padding: 0 var(--space-sm); color: var(--color-ink); background: var(--color-surface); }
.member-list .offline { opacity: .52; }
.spectator-overview-note { grid-row: 3; align-self: center; justify-self: center; display: grid; gap: var(--space-xs); color: var(--color-muted); text-align: center; }
.spectator-overview-note strong { color: var(--color-ink); font: 800 var(--text-md)/1 var(--font-display); }
.focus-sentence > i { color: var(--color-muted); font-style: normal; }
.result-panel > button { margin-top: var(--space-md); }
@media (max-width: 760px) { .bracket-head { align-items: stretch; flex-direction: column; }.bracket-admin-actions { justify-content: flex-start; }.bracket-adjust-form { grid-template-columns: 1fr; }.bracket-adjust-form label { margin-bottom: var(--space-xs); }.bracket-grid { grid-template-columns: 1fr; } }
@keyframes board-recoil { 20% { transform: translate3d(-4px, 1px, 0) rotateX(1deg); } 45% { transform: translate3d(3px, -1px, 0) rotateX(-.5deg); } } @keyframes word-shatter { 38% { transform: translate3d(0, -5px, 28px) rotateX(-12deg) scale(1.025); letter-spacing: .1em; } 72% { transform: translate3d(0, 2px, 0) rotateX(5deg); } }


/* 队伍席位：小人负责人数识别，下方文字预留内网姓名或工号。 */
.seat-row.named-seats { align-items: end; margin: var(--space-lg) 0; }
.named-seats .seat-place { display: grid; grid-template-rows: 76px 1.8em; min-width: 0; text-align: center; }
.named-seats .seat { width: 100%; min-height: 76px; }
.named-seats .seat-place > small { align-self: end; overflow: hidden; padding: 7px 2px 0; color: rgb(188 204 224 / .62); font: 700 clamp(.58rem, .65vw, .7rem)/1.15 var(--font-mono); text-overflow: ellipsis; white-space: nowrap; }
.named-seats .seat.occupied + small { color: rgb(226 235 245 / .9); }.named-seats .seat.offline { opacity: .45; }
.roster-seats { margin: 8px 0 2px !important; }.roster-seats .seat-place { grid-template-rows: 60px 1.8em; }.roster-seats .seat { min-height: 60px; }.roster-seats .seat i { transform: scale(.82); transform-origin: center bottom; }
.free-member-seats { grid-template-columns: repeat(var(--seat-count, 5), minmax(0, 1fr)); min-height: 104px; }

@media (max-width: 1120px) { body:has(.home-stage) { overflow: auto; }.home-stage .home-mode-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }.home-stage { min-height: 100dvh; padding-bottom: 44px; }.event-hub-heading { align-items: flex-start; }.event-hub-actions { width: min(100%, 370px); }.event-editor-panel { grid-template-columns: minmax(180px, .8fr) minmax(230px, 1.2fr) auto; }.event-editor-panel label { display: none; }.official-event-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 760px) { .game-shell:has(.home-stage) { width: min(100% - 22px, 1480px); }.home-stage { padding-top: 76px; }.home-user-slot { top: 16px; right: 0; }.home-brand h1 { font-size: clamp(2.9rem, 15vw, 4.8rem); }.home-brand p { font-size: .74rem; letter-spacing: .06em; }.home-stage .home-mode-grid, .official-event-grid { grid-template-columns: 1fr; }.home-stage .mode-card { min-height: 290px; }.event-hub-heading { flex-direction: column; }.event-hub-actions { width: 100%; }.event-action-card { min-width: 0; }.event-editor-panel { grid-template-columns: 1fr; margin-top: -10px; }.event-editor-actions { width: 100%; }.event-editor-actions button { flex: 1; }.named-seats .seat-place { grid-template-rows: 60px 1.8em; }.named-seats .seat { min-height: 60px; }.named-seats .seat-place > small { font-size: .52rem; }.roster-seats .seat i { transform: scale(.66); } }
@media (max-width: 460px) { .event-hub-actions { grid-template-columns: 1fr; }.event-hub-heading h1 { font-size: clamp(2.7rem, 15vw, 4rem); } }


/* Hallmark · component refinement: high-contrast tournament workbench and converging bracket tree. */
button { border-color: color-mix(in oklab, var(--color-muted) 62%, var(--color-line)); background: var(--color-surface-raised); color: var(--color-ink); white-space: nowrap; }
button.quiet-action { border-color: color-mix(in oklab, var(--color-muted) 52%, var(--color-line)); background: color-mix(in oklab, var(--color-surface-raised) 86%, var(--color-night)); color: var(--color-ink); }
button.danger-action { border-color: var(--color-danger) !important; background: color-mix(in oklab, var(--color-danger) 14%, var(--color-surface-raised)); color: var(--color-ink); }
button:disabled { opacity: .55; border-color: var(--color-line); background: var(--color-surface); color: var(--color-muted); }
@media (hover: hover) { button:not(:disabled):hover { border-color: var(--color-ink); background: color-mix(in oklab, var(--color-surface-raised) 88%, var(--color-ink)); } }

.page-back { display: inline-flex; align-items: center; gap: var(--space-xs); margin-bottom: var(--space-lg); padding-inline: var(--space-md); }
.page-back > span { color: var(--color-focus); font-family: var(--font-mono); }
.event-hub-heading, .event-room-stage > .room-heading { padding-bottom: var(--space-lg); border-bottom: var(--rule) solid color-mix(in oklab, var(--color-muted) 56%, var(--color-line)); }
.event-hub-heading { margin-bottom: var(--space-xl); }

.event-room-tabs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-xs); margin: 0 0 var(--space-xl); padding: var(--space-xs); border: var(--rule) solid color-mix(in oklab, var(--color-muted) 50%, var(--color-line)); border-radius: var(--radius-md); background: var(--color-night-deep); }
.event-room-tabs button { min-height: 48px; border-color: color-mix(in oklab, var(--color-muted) 50%, var(--color-line)); background: var(--color-surface); color: var(--color-ink); font-family: var(--font-display); font-size: var(--text-md); }
.event-room-tabs button.active { border-color: var(--color-focus); background: var(--color-ink); color: var(--color-accent-ink); }
.event-room-tabs button[aria-selected="false"]:focus-visible { outline-color: var(--color-focus); }

.preview-copy { justify-content: space-between; gap: var(--space-md); padding-bottom: var(--space-md); border-bottom: var(--rule) solid var(--color-line); }
.preview-copy .preview-title { color: var(--color-ink); font: 900 clamp(1.3rem, 2vw, 1.8rem)/1 var(--font-display); letter-spacing: 0; }
.preview-copy > span { color: var(--color-muted); font-size: var(--text-sm); }
.arena-preview .team-bank-head { align-items: center; font-size: clamp(1.45rem, 2.5vw, 2.2rem); }
.arena-preview .team-bank-head > span { min-width: 0; overflow: hidden; color: var(--color-ink); text-overflow: ellipsis; white-space: nowrap; }
.preview-round-label { color: var(--color-warning); font: 900 var(--text-md)/1 var(--font-display); letter-spacing: .06em; }
.preview-ready-actions { display: grid; margin-top: var(--space-sm); }
.preview-ready-actions button, .preview-start { width: 100%; }
.team-ready-summary { min-height: 44px; margin: var(--space-sm) 0 0; padding: 12px; border: var(--rule) solid var(--color-line); border-radius: var(--radius-sm); color: var(--color-muted); font: 800 var(--text-sm)/1.4 var(--font-mono); text-align: center; }
.captain-crown { margin-inline-end: 4px; color: var(--color-warning); font-family: var(--font-display); font-style: normal; }
.event-room-stage .seat.occupied i { background: var(--color-muted); }
.event-room-stage .seat.ready { border-bottom-color: var(--color-success); }
.event-room-stage .seat.ready i { background: var(--color-success); }
.event-room-stage .seat.mine { border-bottom-color: var(--color-a); }
.event-room-stage .seat.mine i { background: color-mix(in oklab, var(--color-a) 58%, var(--color-ink)); }
.event-room-stage .seat.mine-ready { border-bottom-color: var(--color-warning); }
.event-room-stage .seat.mine-ready i { background: var(--color-warning); }
.event-room-stage .seat.offline { opacity: .42; }
.captain-line > span:first-child { color: var(--color-ink); }
.roster-head p, .bracket-head p { margin: var(--space-xs) 0 0; color: var(--color-muted); }

.bracket-section { border: 0; padding-top: 0; }
.tournament-tree { display: grid; grid-template-columns: minmax(0, 1fr) minmax(180px, .42fr) minmax(0, 1fr); gap: var(--space-md); align-items: stretch; min-height: 440px; padding: var(--space-lg); overflow-x: auto; border: var(--rule) solid color-mix(in oklab, var(--color-muted) 48%, var(--color-line)); border-radius: var(--radius-md); background: color-mix(in oklab, var(--color-night-deep) 88%, transparent); }
.tree-wing { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(180px, 1fr); gap: var(--space-lg); align-items: stretch; min-width: 0; }
.tree-round-column { position: relative; display: flex; flex-direction: column; justify-content: space-around; gap: var(--space-md); min-width: 0; }
.tree-round-column h3 { margin: 0; color: var(--color-muted); font: 800 var(--text-xs)/1 var(--font-mono); text-align: center; }
.tree-match { position: relative; display: grid; gap: var(--space-xs); min-width: 0; padding: var(--space-sm); border: var(--rule) solid color-mix(in oklab, var(--color-muted) 48%, var(--color-line)); border-radius: var(--radius-sm); background: var(--color-surface); color: var(--color-ink); }
.tree-match::after { content: ''; position: absolute; top: 50%; width: var(--space-lg); border-top: var(--rule) solid color-mix(in oklab, var(--color-muted) 62%, var(--color-line)); }
.tree-wing-left .tree-match::after { left: 100%; }
.tree-wing-right .tree-match::after { right: 100%; }
.tree-match span { min-width: 0; overflow: hidden; color: var(--color-muted); font-weight: 800; text-overflow: ellipsis; white-space: nowrap; }
.tree-match span.advanced { color: var(--color-success); }
.tree-match b { color: var(--color-warning); font: 900 var(--text-sm)/1 var(--font-mono); }
.tree-match.status-running { border-color: var(--color-focus); }
.tree-match.status-complete { background: color-mix(in oklab, var(--color-success) 9%, var(--color-surface)); }
.tree-champion { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--space-md); min-width: 0; padding-inline: var(--space-sm); border-inline: var(--rule) solid color-mix(in oklab, var(--color-warning) 48%, var(--color-line)); text-align: center; }
.tree-champion > span { color: var(--color-warning); font: 900 var(--text-md)/1 var(--font-display); }
.tree-champion > strong { max-width: 100%; overflow: hidden; color: var(--color-ink); font: 900 clamp(1.4rem, 2vw, 2rem)/1.05 var(--font-display); text-overflow: ellipsis; }
.tree-champion .tree-match { width: 100%; }
.tree-champion .tree-match::after { display: none; }
.bracket-adjust-form { padding-top: var(--space-lg); border-top: var(--rule) solid var(--color-line); }

@media (max-width: 760px) {
  .event-room-tabs { grid-template-columns: 1fr; }
  .event-room-tabs button { width: 100%; }
  .preview-copy { align-items: flex-start; }
  .preview-copy > span { text-align: left; }
  .tournament-tree { grid-template-columns: minmax(0, 1fr); gap: var(--space-lg); min-height: 0; padding: var(--space-sm); overflow-x: hidden; }
  .tree-wing { grid-auto-flow: row; grid-auto-columns: auto; grid-template-columns: minmax(0, 1fr); gap: var(--space-lg); }
  .tree-wing-left { grid-row: 1; }
  .tree-champion { grid-row: 2; min-height: 160px; padding-block: var(--space-lg); border-inline: 0; border-block: var(--rule) solid color-mix(in oklab, var(--color-warning) 48%, var(--color-line)); }
  .tree-wing-right { grid-row: 3; }
  .tree-round-column { justify-content: flex-start; }
  .tree-match::after { display: none; }
}

.arena-preview .lobby-divider { gap: var(--space-lg); }
.arena-preview .spectator-button { transform: none; }
.bracket-match > strong { color: var(--color-ink); font: 900 clamp(1.35rem, 2vw, 1.85rem)/1 var(--font-mono); }
.bracket-match > em { font: 800 clamp(.86rem, 1.2vw, 1.05rem)/1.35 var(--font-mono); font-style: normal; }
.named-seats .seat.offline + small { color: var(--color-warning); }

</style>
