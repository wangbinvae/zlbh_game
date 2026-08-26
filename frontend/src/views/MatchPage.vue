<script>
import { useGame } from '../game/game-context'
import PageHeader from '../components/PageHeader.vue'

export default {
  name: 'MatchPage',
  components: { PageHeader },
  setup() { return useGame().match },
}
</script>

<template>
  <PageHeader />
<section class="match-stage" :class="[{ 'trailing-warning': isTrailingParticipantWarning, 'demo-match-stage': demoMode, 'result-active': displayResult }, leadingTeam ? `leading-${leadingTeam.toLowerCase()}` : 'scores-tied']">
      <div class="match-image-background" aria-hidden="true"><i v-for="(background, index) in matchBackgrounds" :key="background" :class="{ active: index === matchBackgroundIndex }" :style="matchBackgroundStyleAt(index)"></i></div>
      <div class="match-content">
        <button type="button" class="match-exit-button" :disabled="!canExitMatch" :title="canExitMatch ? '退出当前页面' : '参赛成员需等待比赛结束'" @click="returnToEvent"><span aria-hidden="true">←</span>{{ isParticipantView ? (canExitMatch ? '退出比赛' : '比赛结束后退出') : '退出观战' }}</button>
        <div v-if="isTrailingParticipantWarning" class="trailing-warning-banner" role="alert">已落后 {{ displayState.trailingBy }} 个字符</div>
        <nav v-if="demoMode" class="match-demo-controls" aria-label="比赛页演示视角"><span>演示视角</span><button type="button" :class="{ active: demoRole === 'player' }" @click="selectDemoRole('player')">参赛者</button><button type="button" :class="{ active: demoRole === 'spectator' }" @click="selectDemoRole('spectator')">观战者</button><button type="button" :class="{ active: demoRole === 'admin' }" @click="selectDemoRole('admin')">管理员</button></nav>
        <div v-if="!isParticipantView && !displayResult" class="match-view-tools"><button type="button" :class="{ active: spectatorMode === 'overview' }" @click="spectatorMode = 'overview'">全局对阵</button><button type="button" :class="{ active: spectatorMode === 'focus' }" :disabled="!focusedPlayer" @click="spectatorMode = 'focus'">聚焦选手</button></div>
        <aside v-if="showMatchControls && displayState.phase !== 'ENDED'" class="admin-match-rail match-admin-controls"><div><span>{{ matchContext === 'FREE' ? '房主控场' : '管理员控场' }}</span><strong>本场 {{ displayState.playerCount }} 人已入场</strong></div><button type="button" @click="toggleAdminPause">{{ displayState.phase === 'PAUSED' ? '继续本场' : '暂停本场' }}</button></aside>
        <section class="tug-arena" aria-label="实时拔河对局">
          <section v-for="team in ['A', 'B']" :key="team" class="arena-player-bank" :class="team === 'A' ? 'team-a' : 'team-b'">
            <article v-for="player in visibleTeamPlayers(team)" :key="player.id" class="arena-player-card" :class="[{ error: player.hasError, active: player.lastInputAt && now - player.lastInputAt < 1200, burst: burstFor(player), mine: isParticipantView && player.id === activePlayerId, focused: !isParticipantView && spectatorMode === 'focus' && watchedPlayerId === player.id }, burstFor(player)?.tone]" :role="isParticipantView ? undefined : 'button'" :tabindex="isParticipantView ? undefined : 0" :aria-pressed="!isParticipantView ? spectatorMode === 'focus' && watchedPlayerId === player.id : undefined" :aria-label="`${player.employeeNo}，${player.score} 分，进度 ${player.confirmed} / ${player.sentenceLength || player.sentence?.length || 0}`" @click="!isParticipantView && chooseSpectator(player.id)" @keydown.enter="!isParticipantView && chooseSpectator(player.id)" @keydown.space.prevent="!isParticipantView && chooseSpectator(player.id)">
              <div class="arena-player-head"><span><i aria-hidden="true"></i>{{ player.id === activePlayerId && isParticipantView ? '我 · ' : '' }}{{ player.employeeNo }}</span><b>{{ player.score }}分 · {{ player.confirmed }}/{{ player.sentenceLength || player.sentence?.length || 0 }}</b></div>
              <p class="player-input-window" aria-label="当前实时输入"><em v-if="!playerInputWindow(player).length">等待输入…</em><template v-for="(group, groupIndex) in groupGlyphParts(playerInputWindow(player))" :key="groupIndex"><span class="glyph-cluster"><span v-for="(item, itemIndex) in group" :key="itemIndex" :class="item.state">{{ item.char }}</span></span><span v-if="groupEndsWithPunctuation(group)" class="glyph-line-break" aria-hidden="true"></span></template></p>
              <span v-if="burstFor(player)" class="player-burst-label" aria-hidden="true">{{ burstFor(player).label }}</span>
            </article>
          </section>
          <div class="rope-stage">
            <p class="sr-only" aria-live="polite">{{ matchTeamAName }} {{ displayState.teamAScore }} 分，{{ matchTeamBName }} {{ displayState.teamBScore }} 分，当前分差 {{ scoreDifference }} 分。</p>
            <div class="arena-field-hud" aria-hidden="true"><span class="arena-boundary boundary-a"><b>底线</b></span><span class="arena-boundary boundary-center"><b>中线</b></span><span class="arena-boundary boundary-b"><b>底线</b></span><span class="arena-field-score field-score-a">{{ displayState.teamAScore }}</span><span class="arena-field-score field-score-b">{{ displayState.teamBScore }}</span><span class="arena-field-gap"><small>{{ scoreGapLabel }}</small><strong>{{ scoreDifference }}</strong></span><div class="arena-rope-motion" :style="{ transform: `translateX(${knotShift})` }"><i class="arena-rope-body"></i><i class="arena-red-knot"><b></b><em></em></i></div></div>
            <div class="spectator-effect-stream" aria-live="polite"><span v-for="effect in visibleSpectatorEffects" :key="effect.id" :class="`effect-${effect.code.split('-')[0]}`"><b>{{ effect.label }}</b><strong v-if="effect.count > 1">×{{ effect.count }}</strong><small>{{ effect.sender }}</small></span></div>
            <section v-if="displayResult" class="arena-result-overlay" aria-live="polite"><div v-for="side in resultSides" :key="side.side" class="result-side" :class="[`team-${side.side.toLowerCase()}`, side.outcome]"><span class="result-figure" :aria-label="side.outcome === 'winner' ? '获胜选手举起奖牌' : '落败选手手持骷髅标记'" role="img"><svg viewBox="0 0 96 112" aria-hidden="true"><circle class="figure-head" cx="48" cy="20" r="13"/><path class="figure-body" d="M31 43 Q48 33 65 43 L70 82 Q48 92 26 82 Z"/><path class="figure-arm" d="M34 48 Q19 56 15 72 M62 48 Q77 55 81 72"/><g v-if="side.outcome === 'winner'" class="figure-medal"><path d="M76 66 L84 86 L74 82 L67 90 L64 70 Z"/><circle cx="76" cy="61" r="12"/><path d="M71 61 L75 65 L82 56"/></g><g v-else class="figure-skull"><path d="M67 55 Q82 46 91 58 Q98 71 86 80 L86 88 L71 88 L71 80 Q59 72 67 55 Z"/><circle cx="74" cy="65" r="3"/><circle cx="85" cy="65" r="3"/><path d="M76 76 L80 72 L84 76 M75 84 L87 84"/></g></svg></span><strong>{{ side.score }}</strong><b>{{ side.name }}</b></div><div class="result-outcome"><h1>{{ winnerLabel }}</h1><p>{{ displayResult.reason }}</p><button type="button" @click="returnToEvent">{{ matchContext === 'FREE' ? '返回自由对战房' : '返回赛事大厅' }}</button></div></section>
          </div>
        </section>
        <section v-if="!displayResult && !isParticipantView && spectatorMode === 'focus' && focusedPlayer" class="focus-player" :class="[{ 'team-a': focusedPlayer.team === 'A', 'team-b': focusedPlayer.team === 'B' }, { error: focusedPlayer.hasError }]" aria-label="聚焦选手输入"><div class="focus-player-head"><span>{{ focusedPlayer.team === 'A' ? matchTeamAName : matchTeamBName }} · {{ focusedPlayer.employeeNo }}</span><strong>{{ focusedPlayer.score }} 分</strong></div><p class="focus-sentence"><template v-for="(group, groupIndex) in groupGlyphParts(playerTypedParts(focusedPlayer))" :key="groupIndex"><span class="glyph-cluster"><span v-for="(item, itemIndex) in group" :key="itemIndex" :class="item.state">{{ item.char }}</span></span><br v-if="groupEndsWithPunctuation(group)"></template><i v-if="!focusedPlayer.typedText">等待该选手输入</i></p><div class="focus-progress"><span>进度 {{ focusedPlayer.confirmed }} / {{ focusedPlayer.sentenceLength || focusedPlayer.sentence?.length || 0 }}</span><span v-if="focusedPlayer.hasError">存在待修正字符</span><span v-else>输入稳定</span></div><div class="spectator-cheer-panel" aria-label="预设助威互动"><button type="button" @click="sendSpectatorEffect('cheer-steady')">稳住节奏</button><button type="button" @click="sendSpectatorEffect('cheer-push')">继续拉开</button><button type="button" @click="sendSpectatorEffect('cheer-sprint')">最后冲刺</button><button type="button" @click="sendSpectatorEffect('flower')">鲜花</button><button type="button" @click="sendSpectatorEffect('bomb')">能量冲击</button></div></section>
        <section v-else-if="!displayResult && isParticipantView" class="own-typing-zone" :class="[typingFx, selectedTeam === 'A' ? 'team-a' : 'team-b', { error: inputHasError }]"><div class="prompt-head"><strong>个人得分 {{ playerScore }}</strong></div><p class="target-text" aria-live="polite"><template v-for="(group, groupIndex) in targetLineGroups" :key="groupIndex"><span class="glyph-cluster"><span v-for="(item, itemIndex) in group" :key="itemIndex" :class="[item.state, item.impact]">{{ item.char }}</span></span><br v-if="groupEndsWithPunctuation(group)"></template></p><textarea id="typing-input" v-model="inputBuffer" aria-label="输入区" :disabled="!canType" :maxlength="sentence.length" :placeholder="canType ? '按字符位置输入；错字可稍后定位修改' : '比赛倒计时、暂停或尚未开始'" @input="sendInput" @paste="queueInput" @compositionstart="composing = true" @compositionend="finishComposition"></textarea><p class="input-feedback"><span v-if="correctionRemaining">句末修正中，还剩 {{ correctionRemaining }} 秒；未修正字符将各扣 2 分。</span><span v-else-if="inputHasError">错字已标红，但不会阻止继续输入；句末前改对不扣分。</span><span v-else>已正确 {{ confirmed }} / {{ sentence.length }} 字；文字和标点均实时 +1。</span></p></section>
        <section v-else-if="!displayResult" class="spectator-overview-note"><strong>十人全局观战</strong><span>点击任意选手卡片，可切换到该选手的实时输入视角。</span><div class="spectator-cheer-panel" aria-label="预设助威互动"><button type="button" @click="sendSpectatorEffect('cheer-steady')">稳住节奏</button><button type="button" @click="sendSpectatorEffect('cheer-push')">继续拉开</button><button type="button" @click="sendSpectatorEffect('cheer-sprint')">最后冲刺</button><button type="button" @click="sendSpectatorEffect('flower')">鲜花</button><button type="button" @click="sendSpectatorEffect('bomb')">能量冲击</button></div></section>
        <section v-if="displayState.phase === 'PREPARING'" class="prematch-countdown" aria-live="assertive" data-transition-seam="official-and-pvp"><span>双方阵容已锁定</span><strong>{{ openingCountdownLabel }}</strong><b v-if="openingCountdownLabel !== '开始PK'">秒后开始</b></section>
      </div>
    </section>
</template>

<style>
/* 十人比赛页只使用服务端状态驱动的短时 transform，Canvas 背景不参与此层渲染。 */
.live-match-panel { width: min(100%, 1220px); margin: var(--space-xl) auto 0; padding: clamp(20px, 3vw, 34px); border: 1px solid rgb(155 184 223 / .26); border-radius: 18px; background: linear-gradient(145deg, rgb(10 18 33 / .88), rgb(5 10 19 / .92)); }.live-panel-head, .focus-player-head, .live-player-head, .live-player-foot, .live-team-title, .focus-progress, .spectator-picker, .spectator-controls { display: flex; align-items: center; justify-content: space-between; gap: var(--space-sm); }.live-panel-head { margin-bottom: var(--space-lg); }.live-panel-head h2 { margin: 0; font-family: var(--font-display); font-size: clamp(1.6rem, 3vw, 2.45rem); }.spectator-controls button, .spectator-picker button { min-height: 34px; padding: 7px 11px; background: rgb(7 13 25 / .8); font-size: .8rem; }.spectator-controls button.active, .spectator-picker button.active { border-color: rgb(232 241 250 / .86); background: rgb(226 236 247 / .9); color: rgb(7 13 25); }.spectator-picker { justify-content: flex-start; flex-wrap: wrap; margin: 0 0 var(--space-lg); padding: 11px 0; border-top: 1px solid var(--color-line); border-bottom: 1px solid var(--color-line); color: var(--color-muted); font-family: var(--font-mono); font-size: .78rem; }.spectator-picker .team-a { border-color: color-mix(in oklab, var(--color-a), white 16%); }.spectator-picker .team-b { border-color: color-mix(in oklab, var(--color-b), white 16%); }.live-team-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-lg); }.live-team-column { display: grid; gap: var(--space-sm); align-content: start; }.live-team-title { padding: 0 2px var(--space-sm); border-bottom: 2px solid var(--color-line); font-family: var(--font-mono); font-size: .82rem; }.live-team-title > span { font-family: var(--font-display); font-size: 1.55rem; }.live-team-column.team-a .live-team-title { border-color: var(--color-a); color: var(--color-a); }.live-team-column.team-b .live-team-title { border-color: var(--color-b); color: var(--color-b); }.live-team-title strong { color: var(--color-muted); font-weight: 700; }.live-player { min-width: 0; padding: 13px 14px; border: 1px solid rgb(154 184 222 / .2); border-left-width: 3px; background: rgb(8 14 27 / .74); transition: transform 160ms var(--ease-out), border-color 160ms var(--ease-out), background-color 160ms var(--ease-out); }.live-team-column.team-a .live-player { border-left-color: var(--color-a); }.live-team-column.team-b .live-player { border-left-color: var(--color-b); }.live-player:not(.mine) { cursor: pointer; }.live-player:not(.mine):hover { transform: translateY(-2px); }.live-player.active { transform: translateX(3px); background: rgb(19 35 60 / .92); }.live-player.error, .focus-player.error, .own-typing-zone.error { border-color: var(--color-warning); }.live-player-head { color: var(--color-ink); font-family: var(--font-display); font-size: 1.05rem; }.live-player-head b { color: var(--color-muted); font-family: var(--font-mono); font-size: .78rem; }.live-player p { min-height: 3.1em; margin: 8px 0; color: rgb(186 206 230 / .88); font-family: var(--font-mono); font-size: .84rem; line-height: 1.65; word-break: break-all; }.live-player-foot, .focus-progress { color: var(--color-muted); font-family: var(--font-mono); font-size: .72rem; }.live-player-foot span:last-child, .focus-progress span:last-child { color: var(--color-warning); }.live-player .correct, .focus-player .correct, .target-text .correct { color: var(--color-success); }.live-player .pending, .focus-player .pending { color: rgb(190 208 229 / .5); }.focus-player { padding: clamp(22px, 4vw, 46px); border: 1px solid var(--color-line); border-left-width: 4px; background: rgb(7 14 26 / .84); }.focus-player.team-a { border-left-color: var(--color-a); }.focus-player.team-b { border-left-color: var(--color-b); }.focus-player-head { color: var(--color-ink); font-family: var(--font-display); font-size: clamp(1.15rem, 2vw, 1.55rem); }.focus-player-head strong { color: var(--color-muted); font-family: var(--font-mono); font-size: .85rem; }.focus-sentence { margin: clamp(22px, 4vw, 42px) 0; color: rgb(221 233 247 / .58); font-size: clamp(2rem, 4.5vw, 4rem); font-weight: 800; letter-spacing: .05em; line-height: 1.45; word-break: break-all; }.own-typing-zone { margin-top: var(--space-xl); padding: clamp(20px, 3vw, 34px); border: 1px solid rgb(219 232 246 / .5); background: rgb(9 16 29 / .92); transition: border-color 140ms var(--ease-out), transform 140ms var(--ease-out); }.own-typing-zone.error { transform: translateX(-3px); }.target-text .error { color: var(--color-warning); text-decoration: underline; text-underline-offset: .18em; }.own-typing-zone textarea { width: 100%; min-height: 104px; resize: vertical; border: 1px solid var(--color-line); border-radius: var(--radius-sm); outline: 2px solid transparent; outline-offset: 1px; background: var(--color-night); color: var(--color-ink); padding: var(--space-md); line-height: 1.6; }.own-typing-zone textarea:focus-visible { outline-color: var(--color-focus); }.own-typing-zone .input-feedback { margin: var(--space-sm) 0 0; color: var(--color-muted); font-size: var(--text-sm); }
@media (max-width: 760px) { .live-panel-head { align-items: flex-start; flex-direction: column; }.live-team-grid { grid-template-columns: 1fr; }.spectator-controls { width: 100%; }.spectator-controls button { flex: 1; }.focus-player-head, .focus-progress { align-items: flex-start; flex-direction: column; }.focus-sentence { font-size: clamp(1.7rem, 9vw, 3rem); } }

/* 比赛页独立为静态背景层；传入多张图后每 40 秒淡入下一张，Canvas 仅保留在大厅。 */
.match-ambient .flow-canvas { display: none; }
.match-stage { position: relative; isolation: isolate; min-height: calc(100dvh - 76px); }
.match-image-background { position: fixed; inset: 0; z-index: -1; overflow: hidden; background: rgb(5 10 19); }
.match-image-background::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgb(4 9 17 / .54), rgb(4 9 17 / .78)); }
.match-image-background i { position: absolute; inset: 0; display: block; background-position: center; background-size: cover; opacity: 0; transform: scale(1.015); transition: opacity 800ms var(--ease-out), transform 2400ms var(--ease-out); }
.match-image-background i.active { opacity: 1; transform: scale(1); }
.match-content { position: relative; }
.match-demo-controls, .admin-match-rail { display: flex; align-items: center; gap: var(--space-sm); margin: 0 auto var(--space-lg); padding: 10px 12px; width: fit-content; max-width: 100%; border: 1px solid rgb(194 213 237 / .26); background: rgb(6 12 23 / .8); }
.match-demo-controls { font-family: var(--font-mono); font-size: var(--text-xs); }.match-demo-controls > span { color: var(--color-muted); margin-right: var(--space-xs); }.match-demo-controls button { min-height: 34px; padding: 6px 10px; font-size: var(--text-xs); }.match-demo-controls button.active { color: var(--color-accent-ink); border-color: var(--color-ink); background: var(--color-ink); }
.admin-match-rail { justify-content: center; width: min(100%, 720px); margin-top: var(--space-lg); }.admin-match-rail > div { display: grid; gap: 3px; margin-right: auto; }.admin-match-rail span { color: var(--color-muted); font-family: var(--font-mono); font-size: var(--text-xs); }.admin-match-rail strong { font-family: var(--font-display); font-size: var(--text-md); }.admin-match-rail button { min-height: 38px; padding: 6px 12px; font-size: var(--text-sm); }.danger-action { border-color: color-mix(in oklab, var(--color-a), white 12%) !important; color: var(--color-a); }
.scoreboard { position: relative; padding: var(--space-lg) 0; border-top: 1px solid rgb(205 220 239 / .22); border-bottom: 1px solid rgb(205 220 239 / .22); }.match-clock small { color: rgb(213 225 240 / .74); }.match-clock small:first-of-type { color: var(--color-warning); }.tug-arena { background: rgb(4 10 20 / .56); backdrop-filter: blur(2px); }.live-match-panel, .own-typing-zone, .result-panel { background: rgb(5 12 23 / .86); box-shadow: inset 0 1px 0 rgb(255 255 255 / .06); }.live-player.active { will-change: transform; }.live-player p { overflow-wrap: anywhere; }.own-typing-zone textarea { font-size: clamp(1rem, 1.45vw, 1.16rem); }
@media (max-width: 760px) { .match-stage { min-height: auto; }.match-demo-controls { width: 100%; flex-wrap: wrap; justify-content: center; }.admin-match-rail { align-items: stretch; flex-wrap: wrap; }.admin-match-rail > div { width: 100%; margin-right: 0; }.admin-match-rail button { flex: 1; }.scoreboard { gap: var(--space-sm); }.match-clock small { max-width: 18ch; }.live-match-panel { padding: var(--space-md); }.live-player { padding: 11px; }.own-typing-zone { padding: var(--space-md); } }

/* Hallmark · macrostructure: Workbench · tone: competitive atmospheric · enrichment: Tier-A CSS rope and input effects */
.match-stage .scoreboard { padding-block: var(--space-md); }.match-stage .score strong { text-shadow: 0 7px 0 color-mix(in oklab, currentColor 22%, transparent), 0 17px 24px color-mix(in oklab, currentColor 16%, transparent); }.match-view-tools { display: flex; align-items: center; justify-content: center; gap: var(--space-xs); margin: var(--space-md) auto 0; color: var(--color-muted); font-family: var(--font-mono); font-size: var(--text-xs); }.match-view-tools button { min-height: 36px; padding-inline: var(--space-sm); background: color-mix(in oklab, var(--color-night) 88%, transparent); white-space: nowrap; }.match-view-tools button.active { border-color: var(--color-ink); background: var(--color-ink); color: var(--color-accent-ink); }
.tug-arena { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-md); min-height: 0; margin-top: var(--space-lg); padding: var(--space-md); overflow: visible; border: 1px solid color-mix(in oklab, var(--color-line) 82%, transparent); border-radius: var(--radius-md); background: color-mix(in oklab, var(--color-night-deep) 78%, transparent); color: var(--color-ink); }.arena-player-bank { display: grid; gap: var(--space-xs); min-width: 0; align-content: start; }.arena-bank-head, .arena-player-head, .arena-player-foot { display: flex; align-items: center; justify-content: space-between; gap: var(--space-xs); }.arena-bank-head { min-height: var(--space-xl); padding-inline: var(--space-xs); border-bottom: 1px solid var(--color-line); color: var(--color-muted); font-family: var(--font-mono); font-size: var(--text-xs); }.arena-bank-head strong { font-family: var(--font-display); font-size: var(--text-md); }.arena-player-bank.team-a .arena-bank-head { border-color: var(--color-a); }.arena-player-bank.team-a .arena-bank-head strong { color: var(--color-a); }.arena-player-bank.team-b .arena-bank-head { border-color: var(--color-b); }.arena-player-bank.team-b .arena-bank-head strong { color: var(--color-b); }.arena-player-card { min-width: 0; min-height: calc(var(--space-3xl) + var(--space-xs)); padding: var(--space-xs) var(--space-sm); border: 1px solid color-mix(in oklab, var(--color-line) 74%, transparent); background: color-mix(in oklab, var(--color-surface) 82%, transparent); transition: transform var(--dur-fast) var(--ease-out), background-color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out); }.arena-player-bank.team-a .arena-player-card { box-shadow: inset 0 2px 0 var(--color-a); }.arena-player-bank.team-b .arena-player-card { box-shadow: inset 0 2px 0 var(--color-b); }.arena-player-card:not(.mine) { cursor: pointer; }.arena-player-card.active { transform: translate3d(3px, 0, 5px); background: color-mix(in oklab, var(--color-surface-raised) 90%, transparent); }.arena-player-card.error { border-color: var(--color-warning); }.arena-player-head { color: var(--color-ink); font-family: var(--font-display); font-size: var(--text-base); }.arena-player-head b, .arena-player-foot { color: var(--color-muted); font-family: var(--font-mono); font-size: var(--text-xs); }.arena-player-card p { min-height: 2.7em; margin: var(--space-2xs) 0; color: color-mix(in oklab, var(--color-ink) 74%, transparent); font-family: var(--font-mono); font-size: clamp(.72rem, .8vw, .84rem); line-height: 1.38; overflow-wrap: anywhere; }.arena-player-card .correct, .focus-player .correct, .target-text .correct { color: var(--color-success); }.arena-player-card .current { color: var(--color-ink); text-decoration: underline; text-decoration-color: color-mix(in oklab, var(--color-warning) 72%, transparent); text-underline-offset: .22em; }.arena-player-card .pending { color: color-mix(in oklab, var(--color-muted) 68%, transparent); }.arena-player-foot span:last-child { color: var(--color-warning); }
.rope-stage { position: relative; order: 1; min-height: 172px; overflow: hidden; border-top: 1px solid color-mix(in oklab, var(--color-line) 68%, transparent); border-bottom: 1px solid color-mix(in oklab, var(--color-line) 68%, transparent); perspective: 980px; transform-style: preserve-3d; }.arena-player-bank.team-a { order: 0; }.arena-player-bank.team-b { order: 2; }.rope-shadow { position: absolute; inset: 50% 7% auto; height: 34px; transform: translateY(-1px) rotateX(71deg) scaleY(.58); background: radial-gradient(ellipse at center, color-mix(in oklab, var(--color-night-deep) 82%, transparent), transparent 70%); filter: blur(7px); }.rope-runner { position: absolute; inset: 0; transition: transform var(--dur-slow) var(--ease-out); will-change: transform; }.rope-core { position: absolute; top: 50%; left: -50%; display: block; width: 200%; height: 23px; transform: translateY(-50%) rotateX(17deg); border-block: 1px solid color-mix(in oklab, var(--color-ink) 34%, transparent); border-radius: 999px; background: linear-gradient(180deg, color-mix(in oklab, var(--color-ink) 58%, var(--color-rope)) 0 10%, var(--color-rope) 29%, color-mix(in oklab, var(--color-night-deep) 42%, var(--color-rope)) 52%, var(--color-rope) 76%, color-mix(in oklab, var(--color-ink) 65%, var(--color-rope)) 100%), repeating-linear-gradient(118deg, transparent 0 5px, color-mix(in oklab, var(--color-night-deep) 48%, transparent) 6px 8px, transparent 9px 15px); box-shadow: 0 5px 0 color-mix(in oklab, var(--color-night-deep) 56%, transparent), 0 12px 17px color-mix(in oklab, var(--color-night-deep) 64%, transparent); }.rope-core::before, .rope-core::after { content: ''; position: absolute; inset: 3px 0; border-radius: inherit; background: repeating-linear-gradient(64deg, transparent 0 6px, color-mix(in oklab, var(--color-ink) 28%, transparent) 7px 9px, transparent 10px 16px); mix-blend-mode: multiply; }.rope-core::after { transform: scaleY(-1); opacity: .62; }.rope-knot { position: absolute; top: 50%; left: 50%; width: 64px; height: 65px; transform: translate(-50%, -50%) rotateX(14deg); border: 2px solid color-mix(in oklab, var(--color-ink) 46%, var(--color-knot)); border-radius: 44% 56% 49% 51% / 55% 43% 57% 45%; background: linear-gradient(108deg, color-mix(in oklab, var(--color-ink) 22%, var(--color-knot)), var(--color-knot) 38%, color-mix(in oklab, var(--color-ink) 36%, var(--color-knot)) 72%); box-shadow: inset 7px 2px 8px color-mix(in oklab, var(--color-ink) 34%, transparent), inset -6px -3px 8px color-mix(in oklab, var(--color-ink) 36%, transparent), 0 12px 18px color-mix(in oklab, var(--color-night-deep) 60%, transparent); }.rope-knot::before, .rope-knot::after { content: ''; position: absolute; inset: 8px 16px; border-inline: 2px solid color-mix(in oklab, var(--color-ink) 46%, transparent); }.rope-knot::after { transform: rotate(90deg); }.rope-knot b, .rope-knot em { position: absolute; left: 50%; display: block; width: 13px; transform: translateX(-50%); border-inline: 2px solid color-mix(in oklab, var(--color-ink) 52%, transparent); background: color-mix(in oklab, var(--color-knot) 88%, var(--color-ink)); }.rope-knot b { top: -17px; height: 98px; }.rope-knot em { top: -5px; height: 74px; transform: translateX(-50%) rotate(90deg); }.win-stake { position: absolute; top: 50%; z-index: 2; display: block; height: 106px; transform: translateY(-50%) rotateX(12deg); border-inline-start: 2px solid color-mix(in oklab, var(--color-ink) 42%, var(--color-warning)); }.win-stake::after { content: ''; position: absolute; inset-inline-start: -7px; top: -5px; width: 12px; height: 12px; border: 2px solid color-mix(in oklab, var(--color-ink) 42%, var(--color-warning)); border-radius: 50%; background: var(--color-night-deep); }.win-stake b { position: absolute; top: calc(100% + 10px); left: 50%; transform: translateX(-50%); white-space: nowrap; color: var(--color-muted); font-family: var(--font-mono); font-size: .62rem; font-weight: 500; }.win-stake-a { left: 11%; }.win-stake-b { right: 11%; }.center-peg { position: absolute; top: 50%; left: 50%; z-index: 1; width: 24px; height: 128px; transform: translate(-50%, -50%) rotateX(10deg); border-radius: 14px 14px 3px 3px; background: linear-gradient(90deg, color-mix(in oklab, var(--color-ink) 70%, transparent), var(--color-muted), color-mix(in oklab, var(--color-night-deep) 54%, var(--color-muted))); box-shadow: 0 10px 12px color-mix(in oklab, var(--color-night-deep) 62%, transparent); }.center-peg::before { content: ''; position: absolute; left: 50%; top: -7px; width: 34px; height: 12px; transform: translateX(-50%); border-radius: 999px; background: var(--color-muted); }.center-peg span { position: absolute; top: calc(100% + 9px); left: 50%; transform: translateX(-50%); white-space: nowrap; color: var(--color-muted); font-family: var(--font-mono); font-size: .62rem; }
.focus-player { width: min(100%, 900px); margin: var(--space-lg) auto 0; }.own-typing-zone { position: relative; isolation: isolate; width: min(100%, 980px); margin: var(--space-lg) auto 0; overflow: hidden; perspective: 1100px; transform-style: preserve-3d; }.target-text { position: relative; transform-style: preserve-3d; }.target-text span { display: inline-block; transform-origin: center bottom; }.target-text .current { position: relative; color: var(--color-ink); text-decoration: underline; text-decoration-color: var(--color-focus); text-underline-offset: .22em; animation: glyph-idle 1.15s var(--ease-in-out) infinite alternate; }.target-text .error { color: var(--color-warning); text-decoration: none; }.typing-effects { position: absolute; inset: 0; z-index: -1; overflow: hidden; pointer-events: none; }.typing-effects i, .typing-effects b { position: absolute; display: block; opacity: 0; }.typing-effects i { top: 22%; width: 40%; height: 3px; background: var(--color-focus); clip-path: polygon(0 42%, 36% 42%, 45% 0, 53% 100%, 65% 48%, 100% 48%, 65% 61%, 53% 100%, 45% 0, 36% 58%, 0 58%); }.typing-effects i:nth-child(1) { left: -3%; transform: rotate(-11deg); }.typing-effects i:nth-child(2) { right: -4%; top: 43%; transform: rotate(9deg); }.typing-effects i:nth-child(3) { left: 32%; top: 66%; width: 28%; transform: rotate(-4deg); }.typing-effects b { top: 44%; left: 50%; width: 9px; height: 9px; background: var(--color-warning); transform: translate3d(-50%, -50%, 0) rotate(18deg); clip-path: polygon(50% 0, 100% 45%, 63% 100%, 0 70%, 12% 21%); }.typing-effects b:nth-of-type(1) { margin-left: -26px; }.typing-effects b:nth-of-type(2) { margin-left: 26px; }.own-typing-zone.strike .target-text .current { animation: glyph-strike 300ms var(--ease-out); }.own-typing-zone.fault { border-color: var(--color-warning); }.own-typing-zone.fault .typing-effects i { opacity: .94; animation: lightning-flash 560ms steps(2, end); }.own-typing-zone.fault .typing-effects b { opacity: 1; animation: fragment-fall 560ms var(--ease-out); }.own-typing-zone.fault .target-text .error { animation: glyph-fracture 560ms var(--ease-out); }.own-typing-zone.error textarea { border-color: var(--color-warning); }.own-typing-zone textarea { position: relative; z-index: 1; outline: 2px solid transparent; outline-offset: 1px; }.own-typing-zone textarea:disabled { opacity: .56; cursor: not-allowed; }.own-typing-zone .input-feedback { min-height: 1lh; }.own-typing-zone textarea:focus-visible { outline-color: var(--color-focus); }
@keyframes glyph-idle { to { transform: translate3d(0, -2px, 14px) rotateX(10deg) rotateY(-7deg); } } @keyframes glyph-strike { 45% { transform: translate3d(0, -9px, 26px) rotateX(-18deg) rotateY(16deg) scale(1.08); color: var(--color-ink); } } @keyframes glyph-fracture { 34% { transform: translate3d(-7px, -10px, 21px) rotateX(34deg) rotateY(-28deg) skewX(-8deg); } 68% { transform: translate3d(6px, 3px, -8px) rotateX(-13deg) rotateY(21deg) skewX(7deg); } } @keyframes lightning-flash { 0%, 100% { opacity: 0; } 20%, 48% { opacity: 1; } 72% { opacity: .2; } } @keyframes fragment-fall { to { transform: translate3d(-50%, 60px, 58px) rotate(176deg); opacity: 0; } }
@media (min-width: 60rem) { .tug-arena { grid-template-columns: minmax(210px, .94fr) minmax(320px, 1.2fr) minmax(210px, .94fr); gap: var(--space-lg); align-items: stretch; min-height: 486px; }.arena-player-bank { grid-column: 1; grid-row: 1; }.arena-player-bank.team-b { grid-column: 3; }.rope-stage { grid-column: 2; grid-row: 1; order: 0; min-height: 0; border-top: 0; border-bottom: 0; border-inline: 1px solid color-mix(in oklab, var(--color-line) 68%, transparent); }.arena-player-card { min-height: calc(var(--space-3xl) + var(--space-sm)); }.arena-player-card:not(.mine):hover { transform: translate3d(3px, -2px, 6px); background: var(--color-surface-raised); } }
@media (max-width: 760px) { .match-view-tools { flex-wrap: wrap; }.match-view-tools > span { width: 100%; text-align: center; }.tug-arena { padding: var(--space-sm); }.arena-player-card { min-height: calc(var(--space-3xl) + var(--space-2xs)); }.rope-stage { min-height: 150px; }.win-stake b, .center-peg span { font-size: .56rem; }.target-text { min-height: 84px; font-size: clamp(1.35rem, 7vw, 2rem); } }
@media (prefers-reduced-motion: reduce) { .arena-player-card, .rope-runner, .target-text .current, .own-typing-zone.strike .target-text .current, .own-typing-zone.fault .typing-effects i, .own-typing-zone.fault .typing-effects b, .own-typing-zone.fault .target-text .error { animation: none; transition-duration: 150ms; transform: none; } }

/* 参赛者输入板：DOM 负责可读的中文实体字，WebGL 只负责瞬态闪电与碎片。 */
.own-typing-zone { --typing-energy: var(--color-b); --typing-energy-soft: rgb(66 167 255 / .28); position: relative; min-height: 286px; padding: clamp(24px, 3.2vw, 40px); border: 1px solid rgb(217 228 239 / .28); border-radius: 18px; background: linear-gradient(145deg, rgb(66 71 76 / .94), rgb(26 30 35 / .97) 46%, rgb(10 14 19 / .99)); box-shadow: inset 0 1px 0 rgb(255 255 255 / .14), inset 0 -28px 42px rgb(0 0 0 / .28), 0 24px 50px rgb(0 0 0 / .26); }
.own-typing-zone.team-a { --typing-energy: var(--color-a); --typing-energy-soft: rgb(255 91 85 / .3); }.own-typing-zone::before { content: ''; position: absolute; inset: 12% 8% 33%; z-index: -1; border-radius: 50%; background: radial-gradient(ellipse at center, rgb(255 255 255 / .28), var(--typing-energy-soft) 24%, transparent 70%); filter: blur(16px); opacity: .84; pointer-events: none; }.typing-vfx { position: absolute; inset: 0; z-index: 0; width: 100%; height: 100%; pointer-events: none; }.own-typing-zone > :not(.typing-vfx) { position: relative; z-index: 1; }
.own-typing-zone .target-text { min-height: 1.65em; margin: clamp(18px, 2.5vw, 32px) 0; color: #f6f7f8; font-family: var(--font-display); font-size: clamp(1.72rem, 3.4vw, 3.25rem); font-weight: 900; letter-spacing: .055em; line-height: 1.46; text-wrap: balance; text-shadow: 0 1px 0 #fff, 0 2px 0 #d8dce0, 0 3px 0 #b7bcc2, 0 4px 0 #8a9098, 0 5px 0 #595e66, 0 11px 18px rgb(0 0 0 / .62), 0 0 16px rgb(255 255 255 / .24); }.own-typing-zone .target-text span { color: inherit; text-shadow: inherit; }.own-typing-zone .target-text .correct { color: #f6f7f8; }.own-typing-zone .target-text .pending { color: rgb(210 214 220 / .46); text-shadow: none; }.own-typing-zone .target-text .current { color: #fff; text-decoration-color: var(--typing-energy); text-shadow: 0 1px 0 #fff, 0 2px 0 #d8dce0, 0 3px 0 #9da3aa, 0 7px 14px rgb(0 0 0 / .54), 0 0 18px rgb(255 255 255 / .7); }.own-typing-zone .target-text .error { color: #fff; text-shadow: 0 2px 0 #c6cbd1, 0 4px 0 #757b83, 0 0 12px var(--typing-energy); }
.own-typing-zone textarea { border-color: rgb(218 227 236 / .32); border-radius: 10px; background: rgb(6 9 13 / .68); box-shadow: inset 0 1px 1px rgb(255 255 255 / .05), 0 8px 20px rgb(0 0 0 / .24); }.own-typing-zone textarea:focus-visible { outline-color: var(--typing-energy); }.own-typing-zone.fault { border-color: var(--typing-energy); animation: board-recoil 520ms var(--ease-out); }.own-typing-zone.fault::before { opacity: 1; background: radial-gradient(ellipse at center, rgb(255 255 255 / .42), var(--typing-energy-soft) 32%, transparent 72%); }.own-typing-zone.finish { border-color: rgb(255 255 255 / .74); }.own-typing-zone.finish .target-text { animation: word-shatter 960ms var(--ease-out); }

/* Fixed match viewport: the referee, spectator and player can see the whole round. */
body:has(.match-stage) { overflow: hidden; }
.game-shell:has(.match-stage) { width: min(100% - 18px, 1800px); height: 100dvh; min-height: 0; padding-block: 8px; overflow: hidden; }
.game-shell:has(.match-stage) .event-header { min-height: 50px; padding-bottom: 7px; }
.match-stage { height: calc(100dvh - 66px); min-height: 0; overflow: hidden; }
.match-content { position: relative; display: grid; grid-template-rows: auto minmax(0, 1fr) clamp(202px, 28vh, 300px); gap: 9px; height: 100%; min-height: 0; }
.match-demo-controls { position: absolute; z-index: 8; top: 3px; left: 50%; margin: 0; transform: translateX(-50%); }
.scoreboard { grid-row: 1; display: flex; justify-content: center; min-height: 39px; padding: 2px 0 7px; border-top: 0; }
.match-clock { display: flex; align-items: baseline; justify-content: center; gap: 14px; }
.match-clock strong { font-family: var(--font-display); font-size: clamp(1.45rem, 2vw, 2.15rem); letter-spacing: .06em; }
.match-clock small { font-family: var(--font-mono); font-size: .74rem; }
.tug-arena { grid-row: 2; min-height: 0; height: 100%; margin-top: 0; padding: 10px; overflow: hidden; }
.arena-bank-head { display: none; }
.arena-player-bank { grid-template-rows: repeat(5, minmax(0, 1fr)); gap: 7px; min-height: 0; align-content: stretch; }
.arena-player-card { height: 100%; min-height: 0; padding: 8px 11px; overflow: hidden; box-shadow: inset 0 1px 0 rgb(255 255 255 / .08) !important; }
.arena-player-card p { min-height: 0; max-height: 2.76em; margin: 4px 0; overflow: hidden; }
.arena-player-bank.team-a .arena-player-card.active { transform: translate3d(-14px, 0, 8px) scale(1.045); transform-origin: right center; background: color-mix(in oklab, var(--color-surface-raised) 93%, transparent); }
.arena-player-bank.team-b .arena-player-card.active { transform: translate3d(14px, 0, 8px) scale(1.045); transform-origin: left center; background: color-mix(in oklab, var(--color-surface-raised) 93%, transparent); }
.rope-stage { overflow: visible; }
.rope-core { left: -74%; width: 248%; height: 12px; border-radius: 999px; background: repeating-linear-gradient(12deg, #caa468 0 3px, #f6dfae 3px 7px, #957247 7px 10px); box-shadow: 0 4px 5px rgb(0 0 0 / .6), 0 -1px 1px rgb(255 248 216 / .35); }
.rope-shadow { height: 18px; filter: blur(8px); opacity: .78; }
.rope-knot { width: 42px; height: 42px; border: 3px solid #dcbc7c; border-radius: 50%; background: radial-gradient(circle at 32% 25%, #fff0c6, #bd8e50 45%, #5d3a20 76%); box-shadow: 0 7px 10px rgb(0 0 0 / .68), inset 0 2px 2px rgb(255 255 255 / .5); }
.center-peg { width: 10px; height: 96px; border: 0; border-radius: 999px; background: linear-gradient(90deg, #4e5861, #dde4e8 48%, #56616b); box-shadow: 0 7px 10px rgb(0 0 0 / .64); }
.center-peg span { display: none; }
.match-view-tools { position: absolute; z-index: 7; top: 2px; right: 0; margin: 0; }
.rope-stage .admin-match-rail { position: absolute; z-index: 6; left: 50%; bottom: 13px; width: min(92%, 540px); margin: 0; transform: translateX(-50%); border-radius: 12px; background: rgb(5 10 18 / .88); backdrop-filter: blur(10px); }
.rope-stage .admin-match-rail > div { min-width: 0; }
.own-typing-zone, .focus-player, .result-panel { grid-row: 3; width: min(100%, 1080px); height: 100%; min-height: 0; margin: 0 auto; padding: clamp(14px, 1.8vw, 24px); overflow: hidden; }
.focus-player { border-radius: 15px; background: linear-gradient(145deg, rgb(66 71 76 / .94), rgb(21 26 32 / .98)); box-shadow: inset 0 1px 0 rgb(255 255 255 / .14), inset 0 -20px 38px rgb(0 0 0 / .3), 0 18px 36px rgb(0 0 0 / .3); perspective: 1000px; }
.focus-sentence { margin: 15px 0; font-family: var(--font-display); font-size: clamp(1.35rem, 2.6vw, 2.5rem); transform: perspective(850px) rotateX(12deg); transform-origin: center bottom; text-shadow: 0 1px 0 #fff, 0 2px 0 #c6ccd2, 0 3px 0 #7c838c, 0 8px 16px rgb(0 0 0 / .58); }
.own-typing-zone { padding: clamp(14px, 1.8vw, 24px); border-radius: 16px; }
.own-typing-zone .target-text { min-height: 0; margin: 10px 0 11px; font-size: clamp(1.32rem, 2.6vw, 2.65rem); line-height: 1.28; transform: perspective(900px) rotateX(11deg); transform-origin: center bottom; }
.own-typing-zone textarea { min-height: 58px; max-height: 76px; resize: none; padding: 9px 12px; }
.own-typing-zone .input-feedback { margin-top: 6px; }
.target-text span { position: relative; }
.own-typing-zone.fault .target-text .error { color: #fff5f5; animation: glyph-wrong .52s steps(2, end); text-shadow: 0 1px 0 #fff, 0 2px 0 #d96e70, 0 4px 0 #6e2027, 0 0 18px rgb(255 46 58 / .96); }
.target-text .blue-strike, .target-text .red-strike { animation: glyph-crack .56s cubic-bezier(.16,.86,.28,1); }
.target-text .blue-strike::after, .target-text .red-strike::after { content: ''; position: absolute; z-index: 2; inset: 5% 16% 2%; pointer-events: none; opacity: .92; background: linear-gradient(112deg, transparent 44%, currentColor 46% 49%, transparent 51%), linear-gradient(67deg, transparent 49%, currentColor 51% 54%, transparent 56%); clip-path: polygon(50% 0, 66% 38%, 48% 57%, 73% 100%, 43% 65%, 28% 100%, 37% 51%, 18% 24%); }
.target-text .blue-strike { color: #fff; text-shadow: 0 1px 0 #fff, 0 2px 0 #c2d7ec, 0 4px 0 #577892, 0 0 20px #42b9ff; }
.target-text .blue-strike::after { color: #5cc9ff; filter: drop-shadow(0 0 7px #158ce6); }
.target-text .red-strike { color: #fff; text-shadow: 0 1px 0 #fff, 0 2px 0 #f2b4b6, 0 4px 0 #8a343b, 0 0 24px #ff3d4d; }
.target-text .red-strike::after { color: #ff6672; filter: drop-shadow(0 0 8px #ff2639); }
@keyframes glyph-wrong { 0%, 100% { transform: translateX(0); } 25% { color: #ff4b59; transform: translateX(-4px) rotate(-2deg); } 55% { color: #fff; transform: translateX(4px) rotate(2deg); } 75% { color: #ff2639; transform: translateX(-2px); } }
@keyframes glyph-crack { 0% { transform: translate3d(0, 0, 0) rotateX(0); } 38% { transform: translate3d(0, -7px, 12px) rotateX(-18deg) scale(1.14); } 100% { transform: translate3d(0, 0, 0) rotateX(0); } }
@media (min-width: 60rem) { .tug-arena { grid-template-columns: minmax(290px, 1.08fr) minmax(470px, 1.58fr) minmax(290px, 1.08fr); gap: clamp(18px, 2.2vw, 42px); } .arena-player-bank.team-a { padding-right: 8px; } .arena-player-bank.team-b { padding-left: 8px; } }
@media (max-width: 760px) { .game-shell:has(.match-stage) { width: 100%; padding: 3px 6px; } .match-stage { height: calc(100dvh - 52px); } .match-content { grid-template-rows: 32px minmax(0, 1fr) 190px; } .match-demo-controls { transform: translateX(-50%) scale(.82); transform-origin: top center; } .match-view-tools { transform: scale(.78); transform-origin: top right; } .tug-arena { grid-template-columns: minmax(0, 1fr) 100px minmax(0, 1fr); gap: 5px; padding: 5px; } .arena-player-card { padding: 5px 6px; } .arena-player-card p { display: none; } .arena-player-foot { display: none; } .arena-player-head { font-size: .84rem; } .rope-core { height: 8px; } .rope-knot { width: 30px; height: 30px; } .center-peg { height: 62px; } .rope-stage .admin-match-rail { bottom: 4px; transform: translateX(-50%) scale(.72); transform-origin: bottom center; } .own-typing-zone .target-text { font-size: clamp(1.08rem, 5.2vw, 1.65rem); } }


/* Match-page completion: preserve the readable target/input stack and keep audience effects inside the arena. */
.match-content { grid-template-rows: auto minmax(0, 1fr) clamp(246px, 35vh, 340px); }
.own-typing-zone { grid-template-rows: auto minmax(44px, 1fr) auto minmax(54px, 68px) auto; gap: 6px; }
.own-typing-zone .prompt-head { grid-row: 1; }
.own-typing-zone .target-text { grid-row: 2; overflow: hidden; }
.own-typing-zone .input-label { grid-row: 3; }
.own-typing-zone textarea { grid-row: 4; }
.own-typing-zone .input-feedback { position: static; grid-row: 5; margin: 0; }
.spectator-effect-stream { position: absolute; z-index: 5; top: 12%; left: 50%; display: grid; gap: 7px; width: min(84%, 390px); transform: translateX(-50%); pointer-events: none; }
.spectator-effect-stream > span { display: flex; align-items: baseline; justify-content: center; gap: 7px; padding: 7px 12px; border: 1px solid color-mix(in oklab, var(--color-focus) 56%, transparent); border-radius: 999px; background: rgb(5 11 20 / .76); color: var(--color-ink); box-shadow: 0 8px 22px rgb(0 0 0 / .3); animation: audience-effect 2.6s var(--ease-out) forwards; backdrop-filter: blur(8px); }
.spectator-effect-stream .effect-flower { border-color: color-mix(in oklab, #ff9fcf 62%, transparent); }
.spectator-effect-stream .effect-bomb { border-color: color-mix(in oklab, var(--color-warning) 72%, transparent); }
.spectator-effect-stream b { font-family: var(--font-display); }
.spectator-effect-stream small { overflow: hidden; color: var(--color-muted); text-overflow: ellipsis; white-space: nowrap; }
.spectator-cheer-panel { display: flex; flex-wrap: wrap; justify-content: center; gap: 7px; margin-top: 10px; }
.spectator-cheer-panel button { min-height: 32px; padding: 5px 10px; font-size: var(--text-xs); }
.focus-player .spectator-cheer-panel { margin-top: auto; }
@keyframes audience-effect { 0% { opacity: 0; transform: translate3d(0, 12px, 0) scale(.96); } 12%, 72% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); } 100% { opacity: 0; transform: translate3d(0, -18px, 0) scale(.98); } }
@media (max-width: 760px) { .match-content { grid-template-rows: 32px minmax(0, 1fr) 210px; }.own-typing-zone { grid-template-rows: auto minmax(40px, 1fr) auto minmax(48px, 58px); }.own-typing-zone .input-feedback { display: none; }.spectator-cheer-panel { margin-top: 5px; }.spectator-cheer-panel button { min-height: 28px; padding: 3px 7px; }.spectator-effect-stream { top: 8%; } }

/* Hallmark · macrostructure: Split Studio · tone: flat competitive broadcast · anchor hue: ion blue · pre-emit critique: P5 H5 E5 S5 R5 V5 */
:root {
  --arena-ink: oklch(11% .025 255);
  --arena-panel: oklch(16% .035 250 / .9);
  --arena-line: oklch(59% .1 235 / .32);
  --arena-blue: oklch(72% .15 230);
  --arena-red: oklch(67% .17 24);
  --arena-gold: oklch(79% .14 80);
  --arena-muted: oklch(68% .035 245);
}

.match-stage { isolation: isolate; }
.match-stage::before { content: ''; position: absolute; inset: 0; z-index: -1; pointer-events: none; background: linear-gradient(180deg, color-mix(in oklab, var(--arena-ink) 80%, transparent), transparent 32%, color-mix(in oklab, var(--arena-ink) 92%, transparent)); }
.match-content { grid-template-rows: auto minmax(0, 1fr) clamp(246px, 32vh, 350px); gap: 12px; }
.match-demo-controls { top: auto; right: 10px; bottom: 8px; left: auto; z-index: 9; transform: scale(.72); transform-origin: bottom right; opacity: .46; transition: opacity 160ms var(--ease-out); }
.match-demo-controls:hover, .match-demo-controls:focus-within { opacity: 1; }
.scoreboard { position: relative; min-height: 46px; padding: 4px 0 9px; border-bottom: 1px solid var(--arena-line); }
.match-clock { gap: 18px; }
.match-clock strong { color: var(--color-text); font-size: clamp(1.62rem, 2.4vw, 2.5rem); text-shadow: 0 0 18px color-mix(in oklab, var(--arena-blue) 38%, transparent); }
.match-clock small { color: var(--arena-muted); }
.match-phase { color: var(--arena-blue); font-family: var(--font-mono); font-size: .68rem; letter-spacing: .14em; }
.tug-arena { position: relative; display: grid; grid-template-columns: minmax(220px, .92fr) minmax(480px, 1.7fr) minmax(220px, .92fr); gap: clamp(16px, 2.8vw, 52px); padding: 4px 0; background: transparent; border: 0; }
.arena-player-bank { display: grid; grid-template-rows: auto repeat(5, minmax(0, 1fr)); gap: 8px; min-height: 0; }
.arena-bank-title { display: flex; align-items: end; justify-content: space-between; min-height: 24px; padding: 0 2px; color: var(--arena-muted); font: 700 .68rem/1 var(--font-mono); letter-spacing: .12em; }
.arena-bank-title strong { color: var(--color-text); font: 800 1.3rem/1 var(--font-display); }
.arena-player-bank.team-a .arena-bank-title { border-left: 2px solid var(--arena-red); padding-left: 8px; }
.arena-player-bank.team-b .arena-bank-title { border-right: 2px solid var(--arena-blue); padding-right: 8px; }
.arena-player-card { display: grid; grid-template-rows: auto 5px auto; gap: 8px; min-height: 0; height: auto; padding: 10px 12px; border: 1px solid color-mix(in oklab, var(--arena-line) 72%, transparent); border-radius: 3px; background: linear-gradient(108deg, color-mix(in oklab, var(--arena-panel) 94%, transparent), color-mix(in oklab, var(--arena-ink) 88%, transparent)); box-shadow: none !important; transition: transform 180ms var(--ease-out), border-color 180ms var(--ease-out), background 180ms var(--ease-out); }
.arena-player-card.mine { border-color: var(--arena-gold); box-shadow: inset 3px 0 0 var(--arena-gold) !important; }
.arena-player-card.active { border-color: var(--arena-blue); background: linear-gradient(108deg, color-mix(in oklab, var(--arena-panel) 96%, transparent), color-mix(in oklab, var(--arena-blue) 11%, var(--arena-ink))); }
.arena-player-bank.team-a .arena-player-card.active { transform: translate3d(8px, 0, 0) !important; }
.arena-player-bank.team-b .arena-player-card.active { transform: translate3d(-8px, 0, 0) !important; }
.arena-player-card.error { border-color: var(--arena-red); }
.arena-player-head { display: flex; justify-content: space-between; align-items: center; color: var(--color-text); font: 800 clamp(.88rem, 1vw, 1.05rem)/1 var(--font-display); }
.arena-player-head b { color: var(--arena-gold); font-family: var(--font-mono); font-size: .84rem; }
.player-progress { height: 5px; overflow: hidden; background: color-mix(in oklab, var(--arena-line) 45%, transparent); }
.player-progress i { display: block; width: 100%; height: 100%; transform: scaleX(0); transform-origin: left center; background: linear-gradient(90deg, var(--arena-blue), color-mix(in oklab, var(--arena-blue) 55%, white)); transition: transform 180ms var(--ease-out); }
.arena-player-bank.team-a .player-progress i { background: linear-gradient(90deg, var(--arena-red), color-mix(in oklab, var(--arena-red) 60%, white)); }
.arena-player-foot { display: flex; justify-content: space-between; color: var(--arena-muted); font: 600 .63rem/1 var(--font-mono); letter-spacing: .03em; }
.arena-player-card.active .arena-player-foot span:last-child { color: var(--arena-blue); animation: arena-pulse 600ms var(--ease-out); }
.arena-player-card.error .arena-player-foot span:last-child { color: var(--arena-red); }

.rope-stage { position: relative; overflow: hidden; min-height: 0; border: 1px solid color-mix(in oklab, var(--arena-line) 68%, transparent); background: radial-gradient(ellipse 55% 65% at 50% 52%, color-mix(in oklab, var(--arena-blue) 18%, transparent), transparent 70%), linear-gradient(155deg, color-mix(in oklab, var(--arena-panel) 86%, transparent), color-mix(in oklab, var(--arena-ink) 96%, transparent)); box-shadow: inset 0 1px 0 color-mix(in oklab, white 14%, transparent), inset 0 -45px 55px color-mix(in oklab, black 26%, transparent); perspective: 980px; }
.rope-stage::before { content: ''; position: absolute; inset: 12% 7% 7%; background: repeating-linear-gradient(90deg, transparent 0 11%, color-mix(in oklab, var(--arena-line) 40%, transparent) 11.1% 11.3%, transparent 11.4% 22%), linear-gradient(165deg, transparent 42%, color-mix(in oklab, var(--arena-blue) 14%, transparent) 42.3% 42.7%, transparent 43%); transform: perspective(720px) rotateX(58deg); transform-origin: bottom; opacity: .78; }
.arena-skyline { position: absolute; inset: 0; pointer-events: none; opacity: .55; background: linear-gradient(90deg, color-mix(in oklab, var(--arena-red) 34%, transparent), transparent 22% 78%, color-mix(in oklab, var(--arena-blue) 34%, transparent)); }
.arena-skyline i { position: absolute; top: 13%; bottom: 19%; width: 1px; background: linear-gradient(transparent, var(--arena-line), transparent); transform: rotate(28deg); }.arena-skyline i:nth-child(1) { left: 25%; }.arena-skyline i:nth-child(2) { left: 50%; transform: none; opacity: .7; }.arena-skyline i:nth-child(3) { right: 25%; transform: rotate(-28deg); }
.win-stake { position: absolute; z-index: 2; top: 17%; bottom: 17%; width: 3px; background: color-mix(in oklab, var(--arena-gold) 90%, transparent); box-shadow: 0 0 14px color-mix(in oklab, var(--arena-gold) 55%, transparent); }.win-stake.left { left: 8%; }.win-stake.right { right: 8%; }.win-stake b { position: absolute; top: -18px; color: var(--arena-gold); font: 800 .62rem/1 var(--font-mono); white-space: nowrap; }.win-stake.left b { left: -9px; }.win-stake.right b { right: -9px; }
.rope-shadow { z-index: 3; top: 50%; width: 82%; background: color-mix(in oklab, black 58%, transparent); }
.rope-runner { z-index: 4; transition: transform 260ms cubic-bezier(.14,.84,.22,1); }
.rope-core { left: -43%; width: 186%; height: 14px; background: repeating-linear-gradient(12deg, #8d6641 0 3px, #e7c17d 3px 7px, #64452c 7px 10px); }
.rope-knot { width: 58px; height: 58px; border: 3px solid color-mix(in oklab, var(--arena-red) 80%, white); background: radial-gradient(circle at 34% 27%, #ffd0c6, #e03d45 38%, #56151e 79%); box-shadow: 0 0 0 7px color-mix(in oklab, var(--arena-red) 13%, transparent), 0 11px 22px color-mix(in oklab, black 70%, transparent), 0 0 24px color-mix(in oklab, var(--arena-red) 80%, transparent); animation: knot-weight 2.8s ease-in-out infinite; }
.rope-knot::after { content: ''; position: absolute; inset: 18%; border: 1px solid color-mix(in oklab, white 70%, transparent); border-radius: 50%; }
.center-peg { z-index: 5; width: 2px; height: 62%; border-radius: 0; background: var(--arena-blue); box-shadow: 0 0 16px color-mix(in oklab, var(--arena-blue) 80%, transparent); }.center-peg span { display: block; position: absolute; top: -18px; left: 50%; transform: translateX(-50%); color: var(--arena-blue); font: 800 .62rem/1 var(--font-mono); white-space: nowrap; }
.rope-caption { position: absolute; z-index: 6; right: 12%; bottom: 7%; left: 12%; display: flex; justify-content: space-between; margin: 0; color: var(--arena-muted); font: 600 .62rem/1 var(--font-mono); }.rope-caption b { color: var(--color-text); letter-spacing: .12em; }
.warning .rope-stage { border-color: color-mix(in oklab, var(--arena-gold) 90%, transparent); }.warning .win-stake { animation: stake-danger .8s ease-in-out infinite; }

.own-typing-zone { display: grid; grid-template-rows: auto minmax(116px, 1fr) auto auto; gap: 7px; padding: clamp(14px, 1.8vw, 24px); border: 1px solid color-mix(in oklab, var(--arena-blue) 58%, transparent); border-radius: 4px; background: linear-gradient(145deg, color-mix(in oklab, var(--arena-panel) 92%, transparent), color-mix(in oklab, var(--arena-ink) 94%, transparent)); box-shadow: inset 0 1px 0 color-mix(in oklab, white 13%, transparent), 0 22px 48px color-mix(in oklab, black 34%, transparent); }
.typing-stage-3d { grid-row: 2; width: 100%; height: 100%; min-height: 120px; outline: 0; }
.own-typing-zone .prompt-head { grid-row: 1; margin: 0; }.own-typing-zone .input-label { grid-row: 3; }.own-typing-zone textarea { grid-row: 4; min-height: 52px; max-height: 72px; margin: 0; border-color: var(--arena-line); border-radius: 3px; background: color-mix(in oklab, var(--arena-ink) 86%, transparent); }.own-typing-zone .input-feedback { position: absolute; right: 22px; bottom: 6px; margin: 0; color: var(--arena-muted); font-size: .66rem; }
.sr-only { position: absolute !important; width: 1px !important; height: 1px !important; padding: 0 !important; margin: -1px !important; overflow: hidden !important; clip: rect(0, 0, 0, 0) !important; white-space: nowrap !important; border: 0 !important; }
@keyframes knot-weight { 0%, 100% { transform: translateY(-50%) rotate(-2deg) scale(1); } 50% { transform: translateY(calc(-50% + 2px)) rotate(2deg) scale(1.035); } }
@keyframes arena-pulse { 50% { color: white; text-shadow: 0 0 9px var(--arena-blue); } }
@keyframes stake-danger { 50% { opacity: .34; filter: brightness(1.7); } }
@media (max-width: 760px) { .match-content { grid-template-rows: 36px minmax(0, 1fr) 205px; gap: 6px; }.match-phase, .match-clock small { display: none; }.tug-arena { grid-template-columns: minmax(0, 1fr) 116px minmax(0, 1fr); gap: 5px; }.arena-player-bank { gap: 4px; }.arena-bank-title { min-height: 18px; font-size: .52rem; }.arena-bank-title strong { font-size: .9rem; }.arena-player-card { grid-template-rows: auto 3px; gap: 4px; padding: 5px 6px; }.arena-player-foot { display: none; }.arena-player-head { font-size: .72rem; }.rope-caption { bottom: 4%; font-size: .48rem; }.rope-core { height: 8px; }.rope-knot { width: 33px; height: 33px; }.win-stake { top: 23%; bottom: 23%; }.own-typing-zone { gap: 4px; padding: 9px 12px; }.typing-stage-3d { min-height: 92px; }.own-typing-zone .input-feedback { display: none; } }
@media (prefers-reduced-motion: reduce) { .rope-knot, .warning .win-stake, .arena-player-card.active .arena-player-foot span:last-child { animation: none; }.rope-runner, .player-progress i { transition-duration: 150ms; } }

/* V2: WebGL arena receives the dominant visual budget; CSS only frames its HUD. */
@media (min-width: 761px) { .match-content { grid-template-rows: auto minmax(0, 1fr) clamp(320px, 39vh, 460px); }.own-typing-zone { grid-template-rows: auto minmax(185px, 1fr) auto auto; }.typing-stage-3d { min-height: 185px; } }
.arena-player-card { grid-template-rows: auto minmax(1.15em, auto) 5px auto; gap: 7px; padding: 9px 12px; }
.player-input-window { display: flex; min-width: 0; margin: 0; overflow: hidden; color: var(--arena-muted); font: 700 .72rem/1.25 var(--font-display); letter-spacing: .035em; white-space: nowrap; }.player-input-window span { min-width: .88em; text-align: center; }.player-input-window .correct { color: var(--color-text); }.player-input-window .current { color: var(--arena-gold); border-bottom: 1px solid var(--arena-gold); background: color-mix(in oklab, var(--arena-gold) 17%, transparent); }.player-input-window .pending { opacity: .42; }
.arena-player-card.burst.blue { border-color: var(--arena-blue); background: linear-gradient(108deg, color-mix(in oklab, var(--arena-blue) 22%, var(--arena-panel)), var(--arena-ink)); animation: player-burst-blue .7s var(--ease-out); }.arena-player-card.burst.red { border-color: var(--arena-red); background: linear-gradient(108deg, color-mix(in oklab, var(--arena-red) 24%, var(--arena-panel)), var(--arena-ink)); animation: player-burst-red .7s var(--ease-out); }.arena-player-foot strong { color: var(--arena-blue); font: 800 .6rem/1 var(--font-mono); letter-spacing: .04em; }.arena-player-card.burst.red .arena-player-foot strong { color: var(--arena-red); }
@keyframes player-burst-blue { 22% { box-shadow: inset 0 0 26px color-mix(in oklab, var(--arena-blue) 68%, transparent) !important; } 100% { box-shadow: none; } }
@keyframes player-burst-red { 22% { box-shadow: inset 0 0 28px color-mix(in oklab, var(--arena-red) 76%, transparent) !important; } 100% { box-shadow: none; } }
@media (max-width: 760px) { .match-content { grid-template-rows: 36px minmax(0, 1fr) 230px; }.arena-player-card { grid-template-rows: auto 3px; gap: 4px; padding: 5px 6px; }.player-input-window, .arena-player-foot { display: none; }.own-typing-zone { grid-template-rows: auto minmax(110px, 1fr) auto auto; }.typing-stage-3d { min-height: 110px; } }

/* V3 Phase 1: CSS only owns the WebGL viewport; the arena itself is Three.js. */
.arena-stage-webgl { position: absolute; z-index: 8; inset: 0; display: block; width: 100%; height: 100%; outline: 0; }
.rope-stage:has(.arena-stage-webgl) { background: #02060b; box-shadow: inset 0 0 90px rgba(0, 0, 0, .78); }
.rope-stage:has(.arena-stage-webgl) .arena-skyline, .rope-stage:has(.arena-stage-webgl) .win-stake, .rope-stage:has(.arena-stage-webgl) .rope-shadow, .rope-stage:has(.arena-stage-webgl) .rope-runner, .rope-stage:has(.arena-stage-webgl) .center-peg, .rope-stage:has(.arena-stage-webgl) .rope-caption { display: none; }
.own-typing-zone { grid-template-rows: auto auto minmax(52px, 1fr); min-height: 128px; }
.own-typing-zone .prompt-head { grid-row: 1; }
.own-typing-zone .input-label { grid-row: 2; }
.own-typing-zone textarea { grid-row: 3; }
@media (min-width: 761px) { .match-content { grid-template-rows: auto minmax(360px, 1fr) minmax(128px, 156px); } }
@media (max-width: 760px) { .own-typing-zone { grid-template-rows: auto auto minmax(48px, 1fr); min-height: 112px; } }

/* Final input-stack ownership: keep the private target, editor and feedback visible in one fixed viewport. */
.match-content { grid-template-rows: auto minmax(0, 1fr) clamp(246px, 35vh, 340px); }
.own-typing-zone { grid-template-rows: auto minmax(44px, 1fr) auto minmax(54px, 68px) auto; gap: 6px; }
.own-typing-zone .prompt-head { grid-row: 1; }
.own-typing-zone .target-text { grid-row: 2; overflow: hidden; }
.own-typing-zone .input-label { grid-row: 3; }
.own-typing-zone textarea { grid-row: 4; }
.own-typing-zone .input-feedback { position: static; grid-row: 5; margin: 0; }
@media (max-width: 760px) { .match-content { grid-template-rows: 32px minmax(0, 1fr) 210px; }.own-typing-zone { grid-template-rows: auto minmax(40px, 1fr) auto minmax(48px, 58px); }.own-typing-zone .input-feedback { display: none; } }
.match-admin-controls { position: absolute; z-index: 10; top: 0; left: 4px; width: min(42vw, 440px); max-width: calc(100% - 8px); margin: 0; padding: 5px 8px; border-radius: 8px; background: rgb(5 10 18 / .9); backdrop-filter: blur(10px); }
.match-admin-controls > div { min-width: 0; }
.match-admin-controls strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@media (max-width: 760px) { .match-admin-controls { top: 34px; width: auto; transform: scale(.74); transform-origin: top left; }.match-admin-controls > div { display: none; } }

/* Match broadcast composition: score hierarchy, live player rails and arena-covering result. */
.match-content { grid-template-rows: 82px minmax(0, 1fr) 92px; }
.match-content:has(.own-typing-zone), .match-content:has(.focus-player) { grid-template-rows: 82px minmax(0, 1fr) clamp(218px, 29vh, 300px); }
.match-content:has(.arena-result-overlay) { grid-template-rows: 82px minmax(0, 1fr) 0; }
.scoreboard { min-height: 0; padding: 0 0 var(--space-xs); border-bottom-color: color-mix(in oklab, var(--arena-line) 74%, transparent); }
.match-clock { display: grid; width: min(100%, 640px); place-items: center; gap: var(--space-2xs); text-align: center; }
.match-clock .match-phase { order: 0; color: var(--color-ink); font-family: var(--font-display); font-size: clamp(1.2rem, 1.58vw, 1.56rem); font-weight: 900; letter-spacing: .12em; line-height: 1; }
.match-clock strong { order: 1; color: var(--color-ink); font-size: clamp(2rem, 2.8vw, 3rem); font-variant-numeric: tabular-nums; letter-spacing: .08em; line-height: .88; }
.match-clock small { order: 2; max-width: none; color: var(--arena-gold); font-size: clamp(.64rem, .72vw, .76rem); line-height: 1; white-space: nowrap; }
.result-active .match-phase { color: var(--arena-gold); }
.match-view-tools { top: var(--space-xs); gap: var(--space-xs); }
.match-view-tools button { min-height: 38px; border-color: color-mix(in oklab, var(--color-ink) 28%, transparent); border-radius: var(--radius-sm); color: var(--arena-muted); background: color-mix(in oklab, var(--arena-ink) 92%, transparent); }
.match-view-tools button.active { border-color: var(--color-ink); color: var(--color-accent-ink); background: color-mix(in oklab, var(--color-ink) 92%, transparent); box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--color-ink) 34%, transparent); }
.match-view-tools button:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px; }
.match-view-tools button:active { transform: translateY(1px); }
.match-view-tools button:disabled { opacity: .42; }

.tug-arena { grid-template-rows: 58px minmax(0, 1fr); row-gap: var(--space-xs); padding: 0; overflow: visible; }
.arena-score-ribbon { position: relative; z-index: 12; grid-column: 1 / -1; grid-row: 1; display: grid; grid-template-columns: minmax(0, 1fr) minmax(54px, 78px) minmax(74px, 96px) minmax(54px, 78px) minmax(0, 1fr); align-items: center; gap: clamp(var(--space-xs), 1.2vw, var(--space-lg)); min-width: 0; min-height: 58px; padding-inline: var(--space-sm); border-block: 1px solid color-mix(in oklab, var(--arena-line) 58%, transparent); background: color-mix(in oklab, var(--arena-ink) 90%, transparent); box-shadow: inset 0 1px 0 color-mix(in oklab, var(--color-ink) 8%, transparent); }
.arena-score-ribbon::after { content: ''; position: absolute; bottom: -1px; left: calc(50% - 22px); width: 44px; height: 2px; background: var(--arena-gold); opacity: .72; transform: scaleX(1); transform-origin: center; }
.arena-team-title { display: grid; min-width: 0; gap: 2px; }
.arena-team-title small { color: var(--arena-muted); font: 800 .58rem/1 var(--font-mono); letter-spacing: .14em; }
.arena-team-title strong { min-width: 0; overflow: hidden; color: var(--color-ink); font-family: var(--font-display); font-size: clamp(1rem, 1.5vw, 1.48rem); line-height: 1; text-overflow: ellipsis; white-space: nowrap; }
.arena-team-title.team-a { justify-self: start; padding-left: var(--space-xs); border-left: 3px solid var(--arena-red); }
.arena-team-title.team-b { justify-self: end; padding-right: var(--space-xs); border-right: 3px solid var(--arena-blue); text-align: right; }
.arena-score { color: var(--color-ink); font-family: var(--font-display); font-size: clamp(2rem, 3vw, 3.1rem); font-variant-numeric: tabular-nums; line-height: .8; text-align: center; }
.arena-score.score-a { color: color-mix(in oklab, var(--arena-red) 88%, white); text-shadow: 0 0 16px color-mix(in oklab, var(--arena-red) 50%, transparent); }
.arena-score.score-b { color: color-mix(in oklab, var(--arena-blue) 88%, white); text-shadow: 0 0 16px color-mix(in oklab, var(--arena-blue) 50%, transparent); }
.arena-score-gap { display: grid; place-items: center; min-width: 0; color: var(--arena-muted); }
.arena-score-gap small { font: 800 .56rem/1 var(--font-mono); letter-spacing: .08em; white-space: nowrap; }
.arena-score-gap strong { color: var(--arena-gold); font: 900 clamp(1.15rem, 1.7vw, 1.65rem)/1 var(--font-display); font-variant-numeric: tabular-nums; }

.arena-player-bank { grid-row: 2; grid-template-rows: repeat(5, minmax(0, 1fr)); gap: var(--space-xs); }
.arena-player-bank.team-a { grid-column: 1; }
.arena-player-bank.team-b { grid-column: 3; }
.arena-player-card { position: relative; grid-template-rows: auto minmax(1.15em, auto) 4px auto; gap: 5px; min-height: 0; padding: 8px 10px; overflow: hidden; border-radius: var(--radius-sm); cursor: default; }
.arena-player-card[role="button"] { cursor: pointer; }
.arena-player-card[role="button"]:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px; }
.arena-player-card[role="button"]:active { transform: scale(.99) !important; }
.arena-player-head span { display: flex; min-width: 0; align-items: center; gap: 6px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.arena-player-head span > i { flex: 0 0 auto; width: 6px; height: 6px; border-radius: 50%; background: var(--arena-muted); box-shadow: 0 0 8px currentColor; }
.team-a .arena-player-head span > i { color: var(--arena-red); background: var(--arena-red); }
.team-b .arena-player-head span > i { color: var(--arena-blue); background: var(--arena-blue); }
.arena-player-head b { display: flex; flex: 0 0 auto; align-items: baseline; gap: 7px; color: var(--color-ink); font-variant-numeric: tabular-nums; }
.arena-player-head b em { color: inherit; font: 800 .72rem/1 var(--font-mono); font-style: normal; }
.arena-player-head b small { color: var(--arena-gold); font: 800 .6rem/1 var(--font-mono); }
.player-input-window { display: flex; align-content: start; flex-wrap: wrap; max-height: 2.5em; overflow: hidden; font-family: var(--font-body); font-size: clamp(.64rem, .72vw, .74rem); font-weight: 700; line-height: 1.25; letter-spacing: .02em; white-space: normal; }
.player-input-window span { min-width: .78em; }
.player-input-window .correct { color: var(--color-ink); }
.player-input-window .error { color: color-mix(in oklab, var(--arena-red) 84%, white); text-decoration: underline; text-decoration-color: var(--arena-red); text-underline-offset: .16em; }
.player-input-window .pending { color: color-mix(in oklab, var(--arena-muted) 70%, transparent); }
.player-input-window em { color: color-mix(in oklab, var(--arena-muted) 72%, transparent); font-style: normal; font-weight: 600; }
.arena-player-foot { font-size: .58rem; }
.arena-player-foot > span:first-child { color: var(--color-ink); font-variant-numeric: tabular-nums; }
.arena-player-foot strong { color: var(--arena-gold); }
.arena-player-card.focused { border-color: var(--color-ink); background: color-mix(in oklab, var(--color-ink) 86%, var(--arena-panel)); box-shadow: inset 0 0 0 1px color-mix(in oklab, white 48%, transparent), 0 0 20px color-mix(in oklab, var(--color-ink) 22%, transparent) !important; }
.arena-player-card.focused .arena-player-head, .arena-player-card.focused .arena-player-head b, .arena-player-card.focused .arena-player-head b small, .arena-player-card.focused .player-input-window .correct, .arena-player-card.focused .arena-player-foot > span:first-child { color: var(--arena-ink); }
.arena-player-card.focused .player-input-window .pending, .arena-player-card.focused .arena-player-foot { color: color-mix(in oklab, var(--arena-ink) 72%, transparent); }
.arena-player-card.good, .arena-player-card.perfect { isolation: isolate; }
.arena-player-card.good { border-color: var(--arena-blue); animation: player-good var(--dur-slow) var(--ease-out); }
.arena-player-card.perfect { border-color: var(--arena-gold); animation: player-perfect var(--dur-slow) var(--ease-out); }
.player-burst-label { position: absolute; z-index: 3; top: 50%; left: 50%; padding: 4px 8px; border: 1px solid currentColor; border-radius: var(--radius-sm); color: var(--arena-blue); background: color-mix(in oklab, var(--arena-ink) 90%, transparent); font: 900 clamp(.78rem, 1vw, 1rem)/1 var(--font-display); letter-spacing: .12em; opacity: 0; transform: translate3d(-50%, -30%, 0) scale(.86); animation: burst-label var(--dur-slow) var(--ease-out) forwards; pointer-events: none; }
.arena-player-card.perfect .player-burst-label { color: var(--arena-gold); }

.rope-stage { grid-column: 2; grid-row: 2; min-height: 0; overflow: hidden; border-color: color-mix(in oklab, var(--arena-line) 72%, transparent); border-radius: var(--radius-sm); background: var(--arena-ink); box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--color-ink) 5%, transparent); }
.arena-stage-webgl { z-index: 1; }
.arena-field-hud { position: absolute; z-index: 3; inset: 0; overflow: hidden; pointer-events: none; }
.arena-field-hud::before { content: ''; position: absolute; inset: 10% 8%; border-block: 1px solid color-mix(in oklab, var(--arena-line) 46%, transparent); background: linear-gradient(90deg, color-mix(in oklab, var(--arena-red) 8%, transparent), transparent 34% 66%, color-mix(in oklab, var(--arena-blue) 8%, transparent)); transform: perspective(680px) rotateX(58deg); transform-origin: bottom; }
.arena-boundary { position: absolute; z-index: 2; top: 12%; bottom: 12%; width: 2px; color: var(--arena-gold); background: currentColor; box-shadow: 0 0 13px currentColor; opacity: .82; }
.arena-boundary b { position: absolute; top: 7px; color: currentColor; font: 800 .56rem/1 var(--font-mono); letter-spacing: .08em; white-space: nowrap; }
.boundary-a { left: 8%; color: color-mix(in oklab, var(--arena-red) 76%, var(--arena-gold)); }
.boundary-a b { left: 7px; }
.boundary-b { right: 8%; color: color-mix(in oklab, var(--arena-blue) 76%, var(--arena-gold)); }
.boundary-b b { right: 7px; }
.boundary-center { left: 50%; width: 1px; background: repeating-linear-gradient(180deg, var(--color-ink) 0 6px, transparent 6px 12px); color: var(--color-ink); box-shadow: 0 0 12px color-mix(in oklab, var(--arena-blue) 68%, transparent); opacity: .7; }
.boundary-center b { left: 50%; transform: translateX(-50%); }
.arena-rope-motion { position: absolute; z-index: 4; inset: 0; transition: transform 360ms var(--ease-out); will-change: transform; }
.arena-rope-body { position: absolute; top: 57%; left: -48%; display: block; width: 196%; height: 17px; transform: translateY(-50%) rotateX(10deg); border-block: 1px solid color-mix(in oklab, var(--color-ink) 34%, transparent); border-radius: 999px; background: repeating-linear-gradient(112deg, color-mix(in oklab, var(--color-rope) 60%, var(--arena-ink)) 0 5px, var(--color-rope) 5px 10px, color-mix(in oklab, var(--color-rope) 68%, var(--color-ink)) 10px 14px); box-shadow: 0 7px 8px color-mix(in oklab, var(--arena-ink) 70%, transparent), 0 0 10px color-mix(in oklab, var(--color-rope) 34%, transparent); }
.arena-rope-body::after { content: ''; position: absolute; inset: 3px 0; border-radius: inherit; background: repeating-linear-gradient(68deg, transparent 0 7px, color-mix(in oklab, var(--arena-ink) 44%, transparent) 7px 9px, transparent 9px 15px); }
.arena-red-knot { position: absolute; top: 57%; left: 50%; width: 54px; height: 54px; transform: translate(-50%, -50%) rotateX(8deg); border: 2px solid color-mix(in oklab, var(--arena-red) 62%, white); border-radius: 46% 54% 43% 57% / 52% 44% 56% 48%; background: linear-gradient(125deg, color-mix(in oklab, var(--arena-red) 58%, white), var(--arena-red) 42%, color-mix(in oklab, var(--arena-red) 68%, var(--arena-ink))); box-shadow: inset 7px 3px 8px color-mix(in oklab, white 17%, transparent), inset -7px -4px 9px color-mix(in oklab, var(--arena-ink) 48%, transparent), 0 8px 18px color-mix(in oklab, var(--arena-ink) 72%, transparent), 0 0 22px color-mix(in oklab, var(--arena-red) 64%, transparent); }
.arena-red-knot::after { content: ''; position: absolute; inset: 14px; border: 1px solid color-mix(in oklab, white 52%, transparent); border-radius: 50%; transform: rotate(45deg); }
.arena-red-knot b, .arena-red-knot em { position: absolute; left: 50%; display: block; width: 10px; height: 72px; border-inline: 2px solid color-mix(in oklab, white 32%, transparent); background: color-mix(in oklab, var(--arena-red) 88%, var(--arena-ink)); }
.arena-red-knot b { top: -10px; transform: translateX(-50%) rotate(8deg); }
.arena-red-knot em { top: -9px; transform: translateX(-50%) rotate(98deg); }
.leading-a .rope-stage { border-color: color-mix(in oklab, var(--arena-red) 48%, var(--arena-line)); }
.leading-b .rope-stage { border-color: color-mix(in oklab, var(--arena-blue) 48%, var(--arena-line)); }
.warning .arena-red-knot { animation: arena-knot-warning 720ms var(--ease-in-out) infinite alternate; }
.spectator-effect-stream { z-index: 5; top: 18%; }

.arena-result-overlay { position: absolute; z-index: 20; inset: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(220px, 1.14fr) minmax(0, 1fr); align-items: center; gap: var(--space-md); padding: clamp(var(--space-md), 3vw, var(--space-2xl)); overflow: hidden; background: color-mix(in oklab, var(--arena-ink) 95%, transparent); box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--color-ink) 12%, transparent); animation: result-enter var(--dur-slow) var(--ease-out); }
.arena-result-overlay::before { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, color-mix(in oklab, var(--arena-red) 14%, transparent), transparent 38% 62%, color-mix(in oklab, var(--arena-blue) 14%, transparent)); pointer-events: none; }
.result-side, .result-outcome { position: relative; z-index: 1; min-width: 0; }
.result-side { display: grid; place-items: center; gap: 3px; color: var(--color-ink); text-align: center; }
.result-side.team-a { grid-column: 1; grid-row: 1; color: var(--arena-red); }
.result-side.team-b { grid-column: 3; grid-row: 1; color: var(--arena-blue); }
.result-side.winner { transform: scale(1.08); }
.result-side.loser { opacity: .56; transform: scale(.88); filter: saturate(.56); }
.result-figure { display: block; width: clamp(62px, 8vw, 98px); color: currentColor; }
.result-figure svg { display: block; width: 100%; overflow: visible; }
.figure-head, .figure-body { fill: currentColor; }
.figure-arm { fill: none; stroke: currentColor; stroke-linecap: round; stroke-width: 7; }
.figure-medal path:first-child, .figure-medal circle { fill: var(--arena-gold); stroke: color-mix(in oklab, var(--arena-gold) 64%, white); stroke-width: 2; }
.figure-medal path:last-child { fill: none; stroke: var(--arena-ink); stroke-linecap: round; stroke-linejoin: round; stroke-width: 3; }
.figure-skull path:first-child { fill: var(--arena-muted); stroke: var(--color-ink); stroke-width: 2; }
.figure-skull circle { fill: var(--arena-ink); }
.figure-skull path:last-child { fill: none; stroke: var(--arena-ink); stroke-linecap: round; stroke-width: 2; }
.result-side > small { color: var(--arena-muted); font: 800 .62rem/1 var(--font-mono); letter-spacing: .14em; }
.result-side > strong { color: currentColor; font: 900 clamp(3.5rem, 7vw, 6.4rem)/.78 var(--font-display); font-variant-numeric: tabular-nums; text-shadow: 0 0 22px color-mix(in oklab, currentColor 44%, transparent); }
.result-side > b { max-width: 100%; overflow: hidden; color: var(--color-ink); font: 800 clamp(.8rem, 1.2vw, 1.12rem)/1.1 var(--font-display); text-overflow: ellipsis; white-space: nowrap; }
.result-outcome { grid-column: 2; grid-row: 1; display: grid; place-items: center; gap: var(--space-sm); text-align: center; }
.result-outcome h1 { max-width: 8ch; margin: 0; overflow-wrap: anywhere; color: var(--color-ink); font-family: var(--font-display); font-size: clamp(2.2rem, 4.2vw, 4.2rem); font-style: normal; font-weight: 900; letter-spacing: .01em; line-height: .88; text-wrap: balance; }
.result-outcome p { max-width: 32ch; margin: 0; color: var(--arena-muted); font-size: clamp(.7rem, .9vw, .88rem); line-height: 1.4; }
.result-outcome button { min-height: 42px; margin-top: var(--space-xs); border-color: var(--color-ink); border-radius: var(--radius-sm); color: var(--arena-ink); background: var(--color-ink); font-weight: 900; }
.result-outcome button:hover { transform: translateY(-1px); }
.result-outcome button:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 3px; }
.result-outcome button:active { transform: translateY(0); }

@keyframes player-good { 28% { transform: translate3d(0, -2px, 0) scale(1.015); box-shadow: inset 0 0 24px color-mix(in oklab, var(--arena-blue) 42%, transparent) !important; } }
@keyframes player-perfect { 28% { transform: translate3d(0, -3px, 0) scale(1.025); box-shadow: inset 0 0 28px color-mix(in oklab, var(--arena-gold) 48%, transparent) !important; } }
@keyframes burst-label { 0% { opacity: 0; transform: translate3d(-50%, -25%, 0) scale(.86); } 24%, 68% { opacity: 1; transform: translate3d(-50%, -50%, 0) scale(1); } 100% { opacity: 0; transform: translate3d(-50%, -72%, 0) scale(.96); } }
@keyframes arena-knot-warning { to { opacity: .84; filter: brightness(1.24); transform: translate(-50%, -50%) rotateX(8deg) scale(1.06); } }
@keyframes result-enter { from { opacity: 0; transform: scale(.98); } to { opacity: 1; transform: none; } }

@media (max-width: 960px) {
  .tug-arena { grid-template-columns: minmax(190px, 1fr) minmax(300px, 1.2fr) minmax(190px, 1fr); gap: var(--space-sm); }
  .arena-score-ribbon { grid-template-columns: minmax(0, 1fr) 48px 66px 48px minmax(0, 1fr); gap: var(--space-xs); }
  .arena-team-title strong { font-size: .92rem; }
  .arena-result-overlay { grid-template-columns: minmax(0, .8fr) minmax(190px, 1.25fr) minmax(0, .8fr); padding: var(--space-md); }
}
@media (max-width: 760px) {
  .match-content, .match-content:has(.own-typing-zone), .match-content:has(.focus-player) { grid-template-rows: 68px minmax(0, 1fr) 194px; }
  .match-content:has(.arena-result-overlay) { grid-template-rows: 68px minmax(0, 1fr) 0; }
  .match-phase, .match-clock small { display: block; }
  .match-clock .match-phase { font-size: .72rem; }
  .match-clock strong { font-size: 1.6rem; }
  .match-clock small { max-width: 52vw; overflow: hidden; font-size: .5rem; text-overflow: ellipsis; white-space: nowrap; }
  .match-view-tools { top: 2px; right: 2px; transform: scale(.72); transform-origin: top right; }
  .tug-arena { grid-template-columns: minmax(0, 1fr) 112px minmax(0, 1fr); grid-template-rows: 42px minmax(0, 1fr); gap: 4px; }
  .arena-score-ribbon { grid-template-columns: minmax(0, 1fr) 24px 34px 24px minmax(0, 1fr); min-height: 42px; padding-inline: 2px; gap: 3px; }
  .arena-team-title { padding-inline: 3px !important; }
  .arena-team-title small { font-size: .42rem; }
  .arena-team-title strong { font-size: .62rem; }
  .arena-score { font-size: 1.05rem; }
  .arena-score-gap small { display: none; }
  .arena-score-gap strong { font-size: .82rem; }
  .arena-player-bank { gap: 3px; }
  .arena-player-card { grid-template-rows: auto 3px; gap: 3px; padding: 4px 5px; border-radius: 4px; }
  .arena-player-head { font-size: .66rem; }
  .arena-player-head b { font-size: .58rem; }
  .player-input-window, .arena-player-foot, .player-burst-label { display: none; }
  .arena-boundary b { display: none; }
  .arena-rope-body { height: 8px; }
  .arena-red-knot { width: 28px; height: 28px; }
  .arena-red-knot b, .arena-red-knot em { width: 5px; height: 39px; border-inline-width: 1px; }
  .arena-red-knot b { top: -5px; }
  .arena-red-knot em { top: -5px; }
  .arena-result-overlay { position: fixed; inset: 54px 6px 6px; grid-template-columns: minmax(0, .8fr) minmax(140px, 1.2fr) minmax(0, .8fr); gap: 5px; padding: var(--space-sm); }
  .result-figure { width: 50px; }
  .result-side > strong { font-size: 2.2rem; }
  .result-side > b { font-size: .64rem; }
  .result-outcome { gap: 6px; }
  .result-outcome h1 { font-size: clamp(1.65rem, 8vw, 2.5rem); }
  .result-outcome p { font-size: .58rem; }
  .result-outcome button { min-height: 36px; padding: 5px 8px; font-size: .68rem; white-space: nowrap; }
}

/* Hallmark · match states: clear exit affordance, replaceable pre-match seam, trailing-side warning only. */
.match-exit-button { position: absolute; z-index: 40; top: 0; left: 0; display: inline-flex; align-items: center; gap: var(--space-xs); min-height: 40px; padding: 7px var(--space-sm); border-color: color-mix(in oklab, var(--color-muted) 64%, var(--color-line)); background: var(--color-surface-raised); color: var(--color-ink); font-size: var(--text-sm); }
.match-exit-button > span { color: var(--color-focus); font-family: var(--font-mono); }
.match-admin-controls { top: 0; left: 50%; width: min(38vw, 420px); transform: translateX(-50%); }
.prematch-countdown { position: absolute; z-index: 30; inset: 0; display: grid; place-content: center; justify-items: center; gap: var(--space-sm); overflow: hidden; background: color-mix(in oklab, var(--color-night-deep) 58%, transparent); color: var(--color-ink); text-align: center; backdrop-filter: blur(13px) saturate(.72); }
.prematch-countdown::before, .prematch-countdown::after { content: ''; position: absolute; top: 50%; width: 42%; border-top: var(--rule-strong) solid var(--color-line); }
.prematch-countdown::before { right: 58%; border-color: var(--color-a); }
.prematch-countdown::after { left: 58%; border-color: var(--color-b); }
.prematch-countdown > span { color: var(--color-muted); font: 800 var(--text-sm)/1 var(--font-mono); letter-spacing: .08em; }
.prematch-countdown > strong { position: relative; z-index: 1; color: var(--color-ink); font: 900 clamp(5rem, 16vw, 11rem)/.78 var(--font-display); font-variant-numeric: tabular-nums; text-shadow: -9px 0 28px color-mix(in oklab, var(--color-a) 38%, transparent), 9px 0 28px color-mix(in oklab, var(--color-b) 38%, transparent); animation: countdown-presence var(--dur-slow) var(--ease-out) both; }
.prematch-countdown > b { color: var(--color-warning); font: 800 var(--text-md)/1 var(--font-mono); }
@keyframes countdown-presence { from { opacity: .25; transform: scale(.94); } to { opacity: 1; transform: scale(1); } }
.trailing-warning::after { content: ''; position: fixed; z-index: 35; inset: 0; border: 6px solid var(--color-danger); border-image: linear-gradient(90deg, color-mix(in oklab, var(--color-danger) 64%, var(--color-warning)), var(--color-danger)) 1; box-shadow: inset 0 0 36px color-mix(in oklab, var(--color-danger) 42%, transparent); pointer-events: none; animation: trailing-frame-alert 1s var(--ease-in-out) infinite alternate; }
.trailing-warning-banner { position: fixed; z-index: 36; top: 8px; left: 50%; min-height: 38px; padding: 9px var(--space-lg); border: var(--rule) solid var(--color-danger); border-radius: var(--radius-sm); background: var(--color-surface-raised); color: var(--color-ink); font: 900 var(--text-md)/1 var(--font-display); transform: translateX(-50%); }
@keyframes trailing-frame-alert { from { opacity: .45; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .prematch-countdown > strong, .trailing-warning::after { animation: none; } }
@media (max-width: 760px) {
  .match-exit-button { transform: scale(.78); transform-origin: top left; }
  .match-admin-controls { top: 34px; left: 50%; transform: translateX(-50%) scale(.74); transform-origin: top center; }
  .trailing-warning-banner { top: 4px; max-width: 58%; min-height: 32px; padding: 7px var(--space-sm); font-size: var(--text-sm); }
}
@media (prefers-reduced-motion: reduce) {
  .arena-player-card.good, .arena-player-card.perfect, .player-burst-label, .warning .arena-red-knot, .arena-result-overlay { animation: none; }
  .arena-rope-motion { transition-duration: 150ms; }
}

/* Final match-page ownership: top-anchored player rails and a flat 2D tug field. */
.match-stage { padding-top: 0; }
.match-content { grid-template-rows: 62px minmax(0, 1fr) 76px; gap: 8px; }
.match-content:has(.own-typing-zone) { grid-template-rows: 62px minmax(0, 1fr) clamp(172px, 22vh, 198px); }
.match-content:has(.focus-player) { grid-template-rows: 62px minmax(0, 1fr) clamp(180px, 23vh, 208px); }
.match-content:has(.arena-result-overlay) { grid-template-rows: 62px minmax(0, 1fr) 0; }
.scoreboard { align-items: start; padding: 0 0 4px; }
.match-clock { gap: 2px; transform: none; }
.match-clock .match-phase { font-size: clamp(1rem, 1.35vw, 1.32rem); line-height: .95; }
.match-clock strong { font-size: clamp(1.8rem, 2.45vw, 2.55rem); line-height: .9; }
.match-clock small { font-size: clamp(.58rem, .66vw, .7rem); }

.tug-arena {
  grid-template-columns: minmax(220px, .94fr) minmax(320px, 1.34fr) minmax(220px, .94fr);
  grid-template-rows: 48px minmax(0, 1fr);
  align-items: stretch;
  gap: 6px 12px;
  min-height: 0;
  padding: 0;
  overflow: hidden;
  border-radius: var(--radius-sm);
}
.arena-score-ribbon {
  min-height: 48px;
  padding-inline: 10px;
  grid-template-columns: minmax(0, 1fr) minmax(42px, 68px) minmax(64px, 82px) minmax(42px, 68px) minmax(0, 1fr);
  gap: clamp(5px, .85vw, 12px);
}
.arena-team-title { align-self: center; }
.arena-team-title strong { font-size: clamp(.92rem, 1.25vw, 1.24rem); }
.arena-score { font-size: clamp(1.7rem, 2.4vw, 2.45rem); }
.arena-score-gap small { font-size: .5rem; }
.arena-score-gap strong { font-size: clamp(1rem, 1.4vw, 1.35rem); }

.arena-player-bank {
  grid-row: 2;
  grid-template-rows: repeat(5, minmax(0, 1fr));
  align-self: stretch;
  align-content: stretch;
  gap: 5px;
  min-height: 0;
  overflow: hidden;
}
.arena-player-bank.team-a { grid-column: 1; padding: 0; }
.arena-player-bank.team-b { grid-column: 3; padding: 0; }
.arena-player-card {
  grid-template-rows: auto minmax(0, 1fr);
  gap: 4px;
  min-height: 0;
  height: auto;
  padding: 6px 8px;
  overflow: hidden;
}
.arena-player-bank.team-a .arena-player-card.active { transform: translateX(4px) !important; }
.arena-player-bank.team-b .arena-player-card.active { transform: translateX(-4px) !important; }
.arena-player-card[role="button"]:active { transform: translateX(0) !important; }
.arena-player-head { align-items: baseline; gap: 5px; font-size: clamp(.68rem, .8vw, .82rem); line-height: 1; }
.arena-player-head span { gap: 4px; }
.arena-player-head span > i { width: 5px; height: 5px; }
.arena-player-head b { max-width: 56%; font-size: clamp(.56rem, .68vw, .68rem); line-height: 1; white-space: nowrap; }
.player-input-window {
  display: flex;
  align-content: flex-start;
  flex-wrap: wrap;
  max-height: none;
  min-height: 0;
  margin: 0;
  overflow: hidden;
  font-family: var(--font-body);
  font-size: clamp(.65rem, .72vw, .75rem);
  font-weight: 700;
  line-height: 1.32;
  letter-spacing: .01em;
  white-space: normal;
}
.player-input-window span { min-width: .74em; }
.player-progress, .arena-player-foot { display: none !important; }

.rope-stage {
  grid-column: 2;
  grid-row: 2;
  align-self: stretch;
  min-height: 0;
  overflow: hidden;
  perspective: none;
  transform-style: flat;
  background:
    linear-gradient(90deg, color-mix(in oklab, var(--arena-red) 10%, transparent), transparent 34% 66%, color-mix(in oklab, var(--arena-blue) 10%, transparent)),
    linear-gradient(180deg, color-mix(in oklab, var(--arena-panel) 72%, transparent), color-mix(in oklab, var(--arena-ink) 96%, transparent));
  box-shadow: inset 0 1px 0 color-mix(in oklab, white 8%, transparent), inset 0 0 38px color-mix(in oklab, black 30%, transparent);
}
.rope-stage::before {
  content: '';
  position: absolute;
  inset: 0;
  opacity: .64;
  background:
    repeating-linear-gradient(0deg, transparent 0 19.7%, color-mix(in oklab, var(--arena-line) 24%, transparent) 19.8% 20%, transparent 20.1% 40%),
    repeating-linear-gradient(90deg, transparent 0 9.8%, color-mix(in oklab, var(--arena-line) 20%, transparent) 9.9% 10%, transparent 10.1% 20%);
  transform: none;
}
.rope-stage::after {
  content: '每差 1 分 · 红结移动 2%';
  position: absolute;
  z-index: 5;
  right: 10px;
  bottom: 8px;
  color: var(--arena-muted);
  font: 700 .54rem/1 var(--font-mono);
  letter-spacing: .06em;
}
.rope-stage .arena-stage-webgl { display: none !important; }
.arena-field-hud::before {
  inset: 9% 8%;
  border-block-color: color-mix(in oklab, var(--arena-line) 48%, transparent);
  background: linear-gradient(90deg, color-mix(in oklab, var(--arena-red) 7%, transparent), transparent 50%, color-mix(in oklab, var(--arena-blue) 7%, transparent));
  transform: none;
}
.arena-boundary { top: 9%; bottom: 9%; width: 1px; box-shadow: none; }
.arena-boundary b { top: 7px; font-size: .5rem; }
.boundary-center { background: repeating-linear-gradient(180deg, var(--color-ink) 0 5px, transparent 5px 10px); box-shadow: none; }
.arena-rope-motion { transform-style: flat; transition: transform 300ms var(--ease-out); }
.arena-rope-body {
  top: 52%;
  height: 12px;
  transform: translateY(-50%);
  border-block: 1px solid color-mix(in oklab, var(--color-ink) 30%, transparent);
  background: repeating-linear-gradient(112deg, color-mix(in oklab, var(--color-rope) 62%, var(--arena-ink)) 0 5px, var(--color-rope) 5px 10px, color-mix(in oklab, var(--color-rope) 76%, var(--color-ink)) 10px 14px);
  box-shadow: 0 5px 8px color-mix(in oklab, black 46%, transparent);
}
.arena-red-knot {
  top: 52%;
  width: 46px;
  height: 46px;
  transform: translate(-50%, -50%);
  border-radius: 38% 62% 42% 58% / 56% 39% 61% 44%;
  box-shadow: inset 5px 2px 6px color-mix(in oklab, white 16%, transparent), inset -5px -3px 7px color-mix(in oklab, black 38%, transparent), 0 6px 12px color-mix(in oklab, black 52%, transparent), 0 0 16px color-mix(in oklab, var(--arena-red) 45%, transparent);
}
.arena-red-knot::after { inset: 12px; transform: rotate(45deg); }
.arena-red-knot b, .arena-red-knot em { width: 8px; height: 62px; }
.arena-red-knot b { top: -8px; transform: translateX(-50%) rotate(7deg); }
.arena-red-knot em { top: -8px; transform: translateX(-50%) rotate(97deg); }
.warning .arena-red-knot { animation-name: arena-knot-warning-flat; }

.own-typing-zone {
  grid-template-rows: minmax(58px, 1fr) minmax(50px, 58px) auto;
  gap: 5px;
  min-height: 0;
  padding: 10px 14px;
  overflow: hidden;
  border-radius: var(--radius-sm);
}
.own-typing-zone .prompt-head { position: absolute; z-index: 2; top: 10px; right: 14px; grid-row: auto; margin: 0; }
.own-typing-zone .prompt-head strong { padding: 3px 7px; color: var(--arena-gold); background: color-mix(in oklab, var(--arena-ink) 76%, transparent); font: 800 .66rem/1 var(--font-mono); }
.own-typing-zone .target-text {
  grid-row: 1;
  min-height: 0;
  margin: 0;
  padding: 2px 108px 0 0;
  overflow: hidden;
  font-size: clamp(1.2rem, 2.15vw, 2rem);
  line-height: 1.2;
  transform: none;
  text-wrap: wrap;
}
.own-typing-zone textarea {
  grid-row: 2;
  min-height: 50px;
  max-height: 58px;
  margin: 0;
  overflow: hidden;
  resize: none;
}
.own-typing-zone .input-feedback { position: static; grid-row: 3; margin: 0; font-size: .62rem; line-height: 1.2; }

.focus-player {
  display: grid;
  grid-template-rows: auto minmax(38px, 1fr) auto auto;
  gap: 5px;
  min-height: 0;
  padding: 10px 14px;
  overflow: hidden;
  border-radius: var(--radius-sm);
  perspective: none;
  background: color-mix(in oklab, var(--arena-panel) 94%, transparent);
}
.focus-player-head { font-size: clamp(.9rem, 1.35vw, 1.2rem); }
.focus-sentence {
  min-height: 0;
  margin: 0;
  overflow: hidden;
  font-size: clamp(1rem, 1.65vw, 1.45rem);
  line-height: 1.25;
  transform: none;
  text-shadow: none;
}
.focus-progress { font-size: .62rem; }
.focus-player .spectator-cheer-panel { gap: 5px; margin: 0; }
.focus-player .spectator-cheer-panel button { min-height: 27px; padding: 3px 8px; }

@keyframes arena-knot-warning-flat { to { opacity: .84; filter: brightness(1.2); transform: translate(-50%, -50%) scale(1.05); } }

@media (max-width: 960px) {
  .tug-arena { grid-template-columns: minmax(180px, .96fr) minmax(230px, 1.16fr) minmax(180px, .96fr); gap: 5px 8px; }
  .arena-score-ribbon { grid-template-columns: minmax(0, 1fr) 36px 52px 36px minmax(0, 1fr); gap: 4px; }
  .arena-team-title strong { font-size: .78rem; }
  .arena-score { font-size: 1.45rem; }
  .arena-player-card { padding: 5px 6px; }
  .arena-player-head { font-size: .64rem; }
  .arena-player-head b { font-size: .55rem; }
  .player-input-window { font-size: .64rem; line-height: 1.28; }
}
@media (max-width: 760px) {
  .match-content, .match-content:has(.own-typing-zone), .match-content:has(.focus-player) { grid-template-rows: 56px minmax(0, 1fr) 172px; }
  .match-content:has(.arena-result-overlay) { grid-template-rows: 56px minmax(0, 1fr) 0; }
  .tug-arena { grid-template-columns: minmax(0, 1fr) 104px minmax(0, 1fr); grid-template-rows: 38px minmax(0, 1fr); gap: 3px; }
  .arena-score-ribbon { min-height: 38px; }
  .arena-player-card { grid-template-rows: auto minmax(0, 1fr); gap: 2px; padding: 3px 4px; }
  .player-input-window { display: flex; font-size: clamp(.5rem, 1.45vw, .6rem); line-height: 1.18; }
  .arena-rope-body { height: 7px; }
  .arena-red-knot { width: 27px; height: 27px; }
  .arena-red-knot b, .arena-red-knot em { width: 4px; height: 36px; }
  .rope-stage::after { display: none; }
  .own-typing-zone { grid-template-rows: minmax(46px, 1fr) 48px; padding: 7px 9px; }
  .own-typing-zone .prompt-head { top: 7px; right: 9px; }
  .own-typing-zone .target-text { padding-right: 88px; font-size: clamp(1rem, 4vw, 1.35rem); }
  .own-typing-zone textarea { min-height: 48px; max-height: 48px; }
  .own-typing-zone .input-feedback { display: none; }
  .focus-player { grid-template-rows: auto minmax(32px, 1fr) auto auto; padding: 7px 9px; }
  .focus-sentence { font-size: .9rem; }
  .focus-progress { flex-direction: row; }
}
@media (prefers-reduced-motion: reduce) {
  .warning .arena-red-knot { animation: none; }
}

/* Annotated score placement: teams and clock at the page edge, scores inside the field. */
.game-shell:has(.match-stage) .event-header {
  position: relative;
  z-index: 30;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: start;
  min-height: 48px;
  padding: 0 12px 4px;
  border-bottom-color: color-mix(in oklab, var(--arena-line) 62%, transparent);
}
.match-header-team {
  align-self: center;
  min-width: 0;
  overflow: hidden;
  color: var(--color-ink);
  font-family: var(--font-display);
  font-size: clamp(1rem, 1.35vw, 1.32rem);
  font-weight: 900;
  line-height: 1;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.match-header-team.team-a { justify-self: start; padding-left: 8px; border-left: 3px solid var(--arena-red); }
.match-header-team.team-b { justify-self: end; padding-right: 8px; border-right: 3px solid var(--arena-blue); text-align: right; }
.game-shell:has(.match-stage) .event-status {
  display: grid;
  align-self: start;
  justify-items: center;
  gap: 4px;
  margin-top: -4px;
  line-height: 1;
}
.game-shell:has(.match-stage) .event-status strong {
  color: var(--color-ink);
  font-family: var(--font-display);
  font-size: clamp(.9rem, 1.15vw, 1.12rem);
  font-weight: 900;
  letter-spacing: .1em;
}
.game-shell:has(.match-stage) .event-status span {
  color: var(--color-ink);
  font-family: var(--font-mono);
  font-size: clamp(1.55rem, 2.15vw, 2.15rem);
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  letter-spacing: .08em;
  text-shadow: 0 0 16px color-mix(in oklab, var(--arena-blue) 34%, transparent);
}

.match-content { grid-template-rows: minmax(0, 1fr) 76px; }
.match-content:has(.own-typing-zone) { grid-template-rows: minmax(0, 1fr) clamp(172px, 22vh, 198px); }
.match-content:has(.focus-player) { grid-template-rows: minmax(0, 1fr) clamp(180px, 23vh, 208px); }
.match-content:has(.arena-result-overlay) { grid-template-rows: minmax(0, 1fr) 0; }
.match-content:has(.match-view-tools), .match-content:has(.match-admin-controls) { padding-top: 44px; }
.tug-arena {
  grid-row: 1;
  grid-template-rows: minmax(0, 1fr);
}
.arena-player-bank, .rope-stage { grid-row: 1; }
.own-typing-zone, .focus-player, .spectator-overview-note { grid-row: 2; }

.arena-field-score {
  position: absolute;
  z-index: 5;
  top: 38%;
  color: var(--color-ink);
  font-family: var(--font-display);
  font-size: clamp(2.5rem, 4.8vw, 4.8rem);
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  line-height: .8;
  opacity: .9;
}
.field-score-a {
  left: 28%;
  color: color-mix(in oklab, var(--arena-red) 90%, white);
  text-shadow: 0 0 20px color-mix(in oklab, var(--arena-red) 40%, transparent);
  transform: translate(-50%, -50%);
}
.field-score-b {
  right: 28%;
  color: color-mix(in oklab, var(--arena-blue) 90%, white);
  text-shadow: 0 0 20px color-mix(in oklab, var(--arena-blue) 40%, transparent);
  transform: translate(50%, -50%);
}
.arena-field-gap {
  position: absolute;
  z-index: 6;
  bottom: 2%;
  left: 50%;
  display: grid;
  justify-items: center;
  gap: 4px;
  min-width: 72px;
  color: var(--arena-muted);
  transform: translateX(-50%);
}
.arena-field-gap small {
  max-width: 18ch;
  overflow: hidden;
  font: 800 .5rem/1 var(--font-mono);
  letter-spacing: .06em;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.arena-field-gap strong {
  color: var(--arena-gold);
  font: 900 clamp(1.35rem, 2vw, 2rem)/.86 var(--font-display);
  font-variant-numeric: tabular-nums;
}

@media (max-width: 760px) {
  .game-shell:has(.match-stage) .event-header { min-height: 48px; padding-inline: 4px; }
  .match-header-team { max-width: 30vw; font-size: .68rem; }
  .match-header-team.team-a { padding-left: 4px; border-left-width: 2px; }
  .match-header-team.team-b { padding-right: 4px; border-right-width: 2px; }
  .game-shell:has(.match-stage) .event-status strong { font-size: .65rem; }
  .game-shell:has(.match-stage) .event-status span { font-size: 1.2rem; }
  .match-content, .match-content:has(.own-typing-zone), .match-content:has(.focus-player) { grid-template-rows: minmax(0, 1fr) 172px; }
  .match-content:has(.arena-result-overlay) { grid-template-rows: minmax(0, 1fr) 0; }
  .match-content:has(.match-view-tools), .match-content:has(.match-admin-controls) { padding-top: 36px; }
  .arena-field-score { top: 39%; font-size: clamp(1.25rem, 5vw, 1.8rem); }
  .field-score-a { left: 27%; }
  .field-score-b { right: 27%; }
  .arena-field-gap { min-width: 48px; }
  .arena-field-gap small { display: none; }
  .arena-field-gap strong { font-size: 1rem; }
}

/* Sentence rhythm: closing punctuation stays with the preceding glyph and ends the visual line. */
.player-input-window, .focus-sentence, .own-typing-zone .target-text {
  line-break: strict;
  word-break: keep-all;
  overflow-wrap: anywhere;
}
.own-typing-zone textarea { line-break: strict; word-break: normal; overflow-wrap: anywhere; }
.player-input-window .glyph-cluster {
  display: inline-flex;
  flex: 0 0 auto;
  min-width: 0;
  white-space: nowrap;
}
.player-input-window .glyph-cluster > span { min-width: .74em; }
.focus-sentence .glyph-cluster, .target-text .glyph-cluster {
  display: inline-block;
  white-space: nowrap;
  transform: none;
}
.player-input-window .glyph-line-break {
  display: block;
  flex-basis: 100%;
  min-width: 100%;
  width: 100%;
  height: 0;
}
.player-input-window .glyph-line-break:last-child,
.focus-sentence br:last-child,
.target-text br:last-child { display: none; }

</style>
