<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { createLobbyScene } from './lobby-scene'

const demoQuery = new URLSearchParams(window.location.search)
const storedEmployeeNo = sessionStorage.getItem('typing-tug-employee-no')
const initialEmployeeNo = demoQuery.get('employeeNo') || storedEmployeeNo || `演示-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
sessionStorage.setItem('typing-tug-employee-no', initialEmployeeNo)
const matchBackgrounds = ['/lobby-flow-background.png']
const demoSentences = ['团队协作，让每一次准确输入都成为推动全队前进的力量。', '清晰目标，能让每一位队员找到节奏并持续稳定发挥。', '准确输入文字与标点，才能保持整支队伍的推进速度。', '冷静观察实时分差，并在关键时刻完成稳定有力的反超。', '彼此配合并保持专注，才能把中央红绳拉向胜利底线。']
const demoPlayers = ['林澄', '杜衡', '程越', '许照', '江屿', '沈遥', '周岩', '陆鸣', '许棠', '顾行']
const openingLinePunctuation = new Set(['“', '‘', '（', '《', '【', '「', '『', '〔', '〈', '(', '[', '{'])
const closingLinePunctuation = new Set(['，', '。', '！', '？', '；', '：', '、', '”', '’', '）', '》', '】', '」', '』', '〕', '〉', '…', '—', ',', '.', '!', '?', ';', ':', ')', ']', '}'])

function createDemoMatch() {
  const players = demoPlayers.map((employeeNo, index) => ({
    id: `demo-${index + 1}`,
    employeeNo,
    team: index < 5 ? 'A' : 'B',
    sentence: demoSentences[index % demoSentences.length],
    confirmed: [11, 8, 14, 6, 9, 12, 7, 10, 5, 13][index],
    score: [11, 6, 14, 4, 9, 12, 7, 8, 3, 13][index],
    hasError: index === 3 || index === 8,
    errorCount: index === 3 || index === 8 ? 1 : 0,
    lastInputAt: Date.now() - index * 120
  }))
  return { type: 'match:state', phase: 'REGULAR', playerCount: 10, teamACount: 5, teamBCount: 5, teamAScore: 44, teamBScore: 43, ropePosition: 49, warning: false, deadlineAt: Date.now() + 118000, players, spectatorCount: 18 }
}

const page = ref('home')
const selectedTeam = ref('A')
const joined = ref(false)
const connected = ref(false)
const composing = ref(false)
const inputBuffer = ref('')
const sentence = ref('')
const confirmed = ref(0)
const playerScore = ref(0)
const employeeNo = ref(initialEmployeeNo)
const notice = ref('')
const dialogPanel = ref(null)
const actionDialog = ref({ open: false, kind: 'notice', tone: 'warning', title: '', message: '', confirmLabel: '知道了', cancelLabel: '取消', showCancel: false, fields: [], error: '', onConfirm: null })
const result = ref(null)
const state = ref({ phase: 'LOBBY', playerCount: 0, teamACount: 0, teamBCount: 0, teamAScore: 0, teamBScore: 0, ropePosition: 50, warning: false, warningGap: 20, trailingTeam: null, trailingBy: 0, deadlineAt: null, players: [], spectatorCount: 0 })
const eventState = ref({ id: 'official-current', name: '第一届“极速键盘侠”杯', owner: 'W32299', createdAt: Date.now(), status: 'REGISTRATION', locked: false, rosterFrozen: false, onlineCount: 0, spectatorCount: 0, teams: [], rounds: [], ranking: [], me: { employeeNo: initialEmployeeNo, teamId: null, spectating: false, admin: initialEmployeeNo === 'W32299' } })
const freeState = ref({ rooms: [], currentRoom: null })
const now = ref(Date.now())
const flowCanvas = ref(null)
const teamName = ref('')
const showTeamCreator = ref(false)
const isSpectating = ref(false)
const spectatorMode = ref('overview')
const watchedPlayerId = ref('')
const recentBursts = ref({})
const sessionPlayerId = ref('')
const myTournamentTeamId = ref(null)
const arenaTeamIds = ref(['tech', 'sales'])
const demoMode = ref(demoQuery.get('demo') === 'match')
const demoRole = ref(['player', 'spectator', 'admin'].includes(demoQuery.get('role')) ? demoQuery.get('role') : 'player')
const demoState = ref(createDemoMatch())
const demoResult = ref(null)
const matchBackgroundIndex = ref(0)
const typingFx = ref('')
const impactRange = ref({ start: -1, end: -1, tone: '' })
const correctCombo = ref({ count: 0, prefix: 0, at: 0 })
const inputPositionStates = ref('')
const correctionDeadlineAt = ref(0)
const bracketSwap = ref({ firstTeamId: '', secondTeamId: '', reason: '' })
const spectatorEffects = ref([])
const eventRoomTab = ref('preview')
const showEventCreator = ref(false)
const eventName = ref('')
const eventActionMode = ref('CREATE')
const selectedOfficialEventId = ref('official-current')
const showFreeRoomCreator = ref(false)
const freeRoomName = ref('')
const freeRoomMode = ref('TEAM')
const matchContext = ref(null)
const matchController = ref(false)
const tournamentTeams = ref(demoMode.value ? [
  { id: 'tech', name: '技术部一队', color: 'a', members: ['林澄', '杜衡', '程越'], captain: '林澄', ready: true, readyAt: '14:02:03' },
  { id: 'sales', name: '销售部战队', color: 'b', members: ['沈遥', '周岩', '陆鸣', '许棠'], captain: '沈遥', ready: true, readyAt: '14:02:15' },
  { id: 'market', name: '市场部战队', color: 'green', members: ['乔予', '方知'], captain: '乔予', ready: false, readyAt: '' },
  { id: 'ops', name: '运营部战队', color: 'gold', members: ['顾行', '唐音', '苏简', '白川', '叶宁'], captain: '顾行', ready: false, readyAt: '' },
] : [])
let socket
let sequence = 0
let timerId
let lobbyScene
let pointerFrame
let pendingPointer
let previousPointer
let reconnectTimer
let destroyed = false
let matchBackgroundTimer
let demoTimer
let demoErrorKey = ''
let typingFxTimer
let lastInputSnapshot = ''

const displayState = computed(() => demoMode.value ? demoState.value : state.value)
const activeMatchRole = computed(() => demoMode.value ? demoRole.value : (joined.value ? 'player' : 'spectator'))
const isParticipantView = computed(() => activeMatchRole.value === 'player')
const activePlayerId = computed(() => demoMode.value ? 'demo-1' : sessionPlayerId.value)
const matchBackgroundStyle = computed(() => ({ backgroundImage: `url("${matchBackgrounds[matchBackgroundIndex.value]}")` }))
const phaseLabel = computed(() => ({ LOBBY: '赛事大厅', PREPARING: '开赛准备', REGULAR: '比赛进行中', PAUSED: '管理员已暂停', REST: '加时休息', OVERTIME: '加时赛', ENDED: '本局结束' }[displayState.value.phase] || displayState.value.phase))
const remaining = computed(() => {
  if (displayState.value.phase === 'LOBBY') return `在线 ${eventState.value.onlineCount || 0} 人`
  if (displayState.value.phase === 'ENDED') return '00:00'
  if (displayState.value.phase === 'PAUSED' && displayState.value.pausedRemainingMillis != null) {
    const seconds = Math.max(0, Math.ceil(displayState.value.pausedRemainingMillis / 1000))
    return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  }
  if (!displayState.value.deadlineAt) return '—'
  const seconds = Math.max(0, Math.ceil((displayState.value.deadlineAt - now.value) / 1000))
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
})
const canType = computed(() => isParticipantView.value && ['REGULAR', 'OVERTIME'].includes(displayState.value.phase) && Boolean(sentence.value))
const targetParts = computed(() => sentenceParts(sentence.value, inputPositionStates.value || confirmed.value, inputBuffer.value))
const targetLineGroups = computed(() => groupGlyphParts(targetParts.value))
const knotShift = computed(() => `${(displayState.value.ropePosition - 50) * .84}%`)
const displayResult = computed(() => demoMode.value ? demoResult.value : result.value)
const totalTournamentPlayers = computed(() => tournamentTeams.value.reduce((total, team) => total + team.members.length, 0))
const readyTeams = computed(() => tournamentTeams.value.filter(team => team.ready))
const orderedTournamentTeams = computed(() => {
  if (!myTournamentTeamId.value) return tournamentTeams.value
  return [...tournamentTeams.value].sort((first, second) => Number(second.id === myTournamentTeamId.value) - Number(first.id === myTournamentTeamId.value))
})
const arenaTeams = computed(() => arenaTeamIds.value.map(id => tournamentTeams.value.find(team => team.id === id)).filter(Boolean))
const emptyArenaTeam = side => ({ id: `empty-${side}`, name: '等待安排', members: [], captain: '待指定', ready: false })
const arenaA = computed(() => arenaTeams.value[0] || tournamentTeams.value[0] || emptyArenaTeam('a'))
const arenaB = computed(() => arenaTeams.value[1] || tournamentTeams.value[1] || emptyArenaTeam('b'))
const myTournamentTeam = computed(() => tournamentTeams.value.find(team => team.id === myTournamentTeamId.value) || null)
const isMyCaptain = computed(() => myTournamentTeam.value?.captainId === eventState.value.me?.sessionId || myTournamentTeam.value?.captain === employeeNo.value)
const myTournamentMember = computed(() => myTournamentTeam.value?.members?.find(member => member.id === eventState.value.me?.sessionId) || null)
const isMyTournamentMemberReady = computed(() => Boolean(myTournamentMember.value?.ready))
const isEventAdmin = computed(() => Boolean(eventState.value.me?.admin))
const currentEventRound = computed(() => eventState.value.rounds?.at(-1) || null)
const currentRoundMatches = computed(() => currentEventRound.value?.matches || [])
const bracketTeam = teamId => tournamentTeams.value.find(team => team.id === teamId) || emptyArenaTeam(teamId || 'pending')
const openingTeamCount = computed(() => {
  const openingRound = eventState.value.rounds?.[0]
  if (!openingRound) return tournamentTeams.value.length
  return (openingRound.matches?.length || 0) * 2 + (openingRound.byeTeamId ? 1 : 0)
})
const tournamentRoundCount = computed(() => Math.max(1, Math.ceil(Math.log2(Math.max(2, openingTeamCount.value)))))
function roundStageLabel(number) {
  if (number >= tournamentRoundCount.value) return '决赛'
  if (number === tournamentRoundCount.value - 1) return '半决赛'
  return '淘汰赛'
}
const previewMatch = computed(() => {
  const rounds = eventState.value.rounds || []
  return rounds.flatMap(round => round.matches || []).find(match => match.id === eventState.value.activeMatchId)
    || rounds.at(-1)?.matches?.find(match => match.status === 'PENDING')
    || null
})
const previewRound = computed(() => (eventState.value.rounds || []).find(round => round.matches?.some(match => match.id === previewMatch.value?.id)) || currentEventRound.value)
const previewRoundLabel = computed(() => previewRound.value ? roundStageLabel(previewRound.value.number) : '等待排定')
const previewTeamsReady = computed(() => Boolean(previewMatch.value && arenaA.value.ready && arenaB.value.ready))
const bracketTreeRounds = computed(() => (eventState.value.rounds || []).filter(round => round.number < tournamentRoundCount.value).map(round => {
  const items = (round.matches || []).map(match => ({ kind: 'match', id: match.id, match }))
  if (round.byeTeamId) items.push({ kind: 'bye', id: `bye-${round.number}`, teamId: round.byeTeamId })
  const splitAt = Math.ceil(items.length / 2)
  return { ...round, label: roundStageLabel(round.number), left: items.slice(0, splitAt), right: items.slice(splitAt) }
}))
const bracketFinalRound = computed(() => (eventState.value.rounds || []).find(round => round.number >= tournamentRoundCount.value) || null)
const eventStatusLabel = computed(() => ({ REGISTRATION: '等待组队', BRACKET_DRAFT: '初赛待发布', RUNNING: '赛事进行中', ROUND_DRAFT: '下一轮待确认', COMPLETED: '赛事已结束' }[eventState.value.status] || eventState.value.status))
const officialEvents = computed(() => {
  const events = eventState.value.events
  return Array.isArray(events) && events.length ? events.slice(0, 3) : [eventState.value]
})
const selectedOfficialEvent = computed(() => officialEvents.value.find(event => event.id === selectedOfficialEventId.value) || officialEvents.value[0] || null)
const showEventRoom = computed(() => page.value === 'room')
const freeRooms = computed(() => freeState.value.rooms || [])
const currentFreeRoom = computed(() => freeState.value.currentRoom || null)
const matchTeamAName = computed(() => matchContext.value === 'FREE'
  ? (currentFreeRoom.value?.teamA?.[0]?.employeeNo ? `${currentFreeRoom.value.teamA[0].employeeNo} 的队伍` : 'A组')
  : arenaA.value.name)
const matchTeamBName = computed(() => matchContext.value === 'FREE'
  ? (currentFreeRoom.value?.teamB?.[0]?.employeeNo ? `${currentFreeRoom.value.teamB[0].employeeNo} 的队伍` : 'B组')
  : arenaB.value.name)
const scoreDifference = computed(() => Math.abs(displayState.value.teamAScore - displayState.value.teamBScore))
const leadingTeam = computed(() => displayState.value.teamAScore === displayState.value.teamBScore ? '' : displayState.value.teamAScore > displayState.value.teamBScore ? 'A' : 'B')
const scoreGapLabel = computed(() => leadingTeam.value
  ? `${leadingTeam.value === 'A' ? matchTeamAName.value : matchTeamBName.value}领先`
  : '当前平分')
const matchStatusLabel = computed(() => displayResult.value || displayState.value.phase === 'ENDED' ? '比赛结束' : phaseLabel.value)
const winnerLabel = computed(() => displayResult.value?.winner === 'A' ? `${matchTeamAName.value}获胜` : displayResult.value?.winner === 'B' ? `${matchTeamBName.value}获胜` : '比赛结束')
const resultSides = computed(() => ['A', 'B'].map(side => ({
  side,
  name: side === 'A' ? matchTeamAName.value : matchTeamBName.value,
  score: side === 'A' ? (displayResult.value?.teamAScore ?? displayState.value.teamAScore) : (displayResult.value?.teamBScore ?? displayState.value.teamBScore),
  outcome: displayResult.value?.winner === side ? 'winner' : displayResult.value?.winner ? 'loser' : 'neutral',
})))
const myFreeSide = computed(() => currentFreeRoom.value?.me?.side || null)
const isFreeCaptain = computed(() => Boolean(currentFreeRoom.value?.me?.captain))
const isFreeOwner = computed(() => Boolean(currentFreeRoom.value?.me?.owner))
const freeRoomLimit = computed(() => currentFreeRoom.value?.mode === 'SOLO' ? 1 : 5)
const freeRoomReady = computed(() => Boolean(currentFreeRoom.value?.readyA && currentFreeRoom.value?.readyB && currentFreeRoom.value?.teamA?.length && currentFreeRoom.value?.teamB?.length))
const showMatchControls = computed(() => demoMode.value ? demoRole.value === 'admin' : matchController.value)
const pageStatusLabel = computed(() => page.value === 'events' ? '活跃赛事' : page.value === 'room' ? eventStatusLabel.value : page.value === 'free' ? '自由对战大厅' : page.value === 'free-room' ? '自由对战房' : phaseLabel.value)
const livePlayers = computed(() => displayState.value.players || [])
const myLivePlayer = computed(() => livePlayers.value.find(player => player.id === activePlayerId.value) || null)
const otherLivePlayers = computed(() => livePlayers.value.filter(player => player.id !== activePlayerId.value))
const focusedPlayer = computed(() => livePlayers.value.find(player => player.id === watchedPlayerId.value) || livePlayers.value[0] || null)
const inputHasError = computed(() => inputPositionStates.value.includes('e') || [...inputBuffer.value].some((char, index) => char !== [...sentence.value][index]))
const correctionRemaining = computed(() => correctionDeadlineAt.value ? Math.max(0, Math.ceil((correctionDeadlineAt.value - now.value) / 1000)) : 0)
const visibleSpectatorEffects = computed(() => spectatorEffects.value.filter(effect => effect.until > now.value))
const openingCountdownLabel = computed(() => {
  if (displayState.value.phase !== 'PREPARING' || !displayState.value.deadlineAt) return ''
  const seconds = Math.max(0, Math.ceil((displayState.value.deadlineAt - now.value) / 1000))
  return seconds > 1 ? String(seconds) : '开始PK'
})
const isTrailingParticipantWarning = computed(() => Boolean(isParticipantView.value && displayState.value.warning && displayState.value.trailingTeam === selectedTeam.value))
const canExitMatch = computed(() => !isParticipantView.value || Boolean(displayResult.value) || displayState.value.phase === 'ENDED')
const previousPlayerScores = new Map()

function connect() {
  if (socket?.readyState === WebSocket.OPEN || socket?.readyState === WebSocket.CONNECTING) return
  socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`)
  socket.onopen = () => {
    connected.value = true
    notice.value = ''
    socket.send(JSON.stringify({ type: 'identity:set', employeeNo: employeeNo.value }))
  }
  socket.onclose = () => {
    connected.value = false
    if (!destroyed && !result.value) reconnectTimer = setTimeout(connect, 1000)
  }
  socket.onerror = () => {}
  socket.onmessage = ({ data }) => receive(JSON.parse(data))
}

function selectOfficialEvent(eventId) {
  if (!eventId) return
  selectedOfficialEventId.value = eventId
  if (eventState.value.id !== eventId) sendEvent('event:select', { eventId })
}
function enterEvent(eventId = selectedOfficialEvent.value?.id) {
  selectOfficialEvent(eventId)
  page.value = 'room'
  notice.value = ''
}
function openEventHub() { page.value = 'events'; notice.value = '' }
function returnHome() { page.value = 'home'; notice.value = '' }
function openFreeLobby() { page.value = 'free'; notice.value = '' }
function openActionDialog({ kind = 'notice', tone = 'warning', title = '操作提醒', message = '', confirmLabel = '知道了', cancelLabel = '取消', fields = [], onConfirm = null }) {
  notice.value = message
  actionDialog.value = { open: true, kind, tone, title, message, confirmLabel, cancelLabel, showCancel: kind !== 'notice', fields: fields.map(field => ({ ...field })), error: '', onConfirm }
  nextTick(() => dialogPanel.value?.querySelector('input, select, textarea, button')?.focus())
}
function setNotice(message, title = '操作提醒', tone = 'warning') { openActionDialog({ title, message, tone }) }
function closeActionDialog() {
  actionDialog.value = { open: false, kind: 'notice', tone: 'warning', title: '', message: '', confirmLabel: '知道了', cancelLabel: '取消', showCancel: false, fields: [], error: '', onConfirm: null }
}
function submitActionDialog() {
  const values = Object.fromEntries(actionDialog.value.fields.map(field => [field.name, String(field.value ?? '')]))
  const validationError = actionDialog.value.onConfirm?.(values)
  if (typeof validationError === 'string' && validationError) {
    actionDialog.value.error = validationError
    return
  }
  closeActionDialog()
}
function formatEventDate(value) {
  const date = new Date(value || Date.now())
  if (Number.isNaN(date.getTime())) return '待公布'
  return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}
function memberAt(members, seat) { return members?.[seat - 1] || null }
function memberLabel(member) {
  if (!member) return '待加入'
  if (typeof member === 'string') return member
  const label = member.id === eventState.value.me?.sessionId ? '我' : member.employeeNo || '待同步'
  return member.online === false ? `${label} · 离线` : label
}
function sendEvent(type, payload = {}) {
  if (socket?.readyState !== WebSocket.OPEN) return setNotice('服务尚未连接，请稍后重试。')
  socket.send(JSON.stringify({ type, ...payload }))
}
function joinTournamentTeam(teamId) {
  const target = tournamentTeams.value.find(team => team.id === teamId)
  if (!target || target.members.length >= 5) return setNotice('该战队已满员，请选择其他战队。')
  if (myTournamentTeamId.value === teamId) return setNotice(`你已经在 ${target.name} 中。`)
  sendEvent('event:team:join', { teamId })
}
function leaveTournamentTeam(showNotice = true) {
  if (!myTournamentTeam.value) return
  if (eventState.value.locked && isMyCaptain.value) return setNotice('对阵名单已锁定，队长不能主动退出。若临时断线，席位会保留；同一工号重连后将自动归队。', '队长席位已锁定')
  sendEvent('event:team:leave')
  if (showNotice) notice.value = '正在离开当前战队…'
}
function createTournamentTeam() {
  const name = teamName.value.trim()
  if (!name) return setNotice('请先填写战队名称。')
  sendEvent('event:team:create', { name })
  teamName.value = ''
  showTeamCreator.value = false
  notice.value = `正在创建 ${name}…`
}
function openEventEditor(mode) {
  if (mode === 'CREATE' && officialEvents.value.length >= 3) return setNotice('最多只能同时开放 3 场赛事，请先更换其中一场。')
  if (mode === 'REPLACE' && !selectedOfficialEvent.value) return setNotice('请先选择要更换的赛事。')
  eventActionMode.value = mode
  eventName.value = mode === 'REPLACE' ? selectedOfficialEvent.value?.name || '' : ''
  showEventCreator.value = true
  notice.value = ''
}
function submitOfficialEvent() {
  const name = eventName.value.trim()
  if (!name) return setNotice('请先填写赛事名称。')
  if (eventActionMode.value === 'REPLACE') sendEvent('event:replace', { eventId: selectedOfficialEvent.value?.id, name })
  else sendEvent('event:create', { name })
  eventName.value = ''
  showEventCreator.value = false
  notice.value = eventActionMode.value === 'REPLACE' ? `正在更换为“${name}”…` : `正在创建“${name}”…`
}
function createFreeRoom() {
  const name = freeRoomName.value.trim()
  if (!name) return setNotice('请先填写房间名称。')
  sendEvent('free:room:create', { name, mode: freeRoomMode.value })
  freeRoomName.value = ''
  showFreeRoomCreator.value = false
  notice.value = `正在创建“${name}”…`
}
function enterFreeRoom(roomId) { sendEvent('free:room:enter', { roomId }); notice.value = '正在进入自由对战房…' }
function leaveFreeRoom() { sendEvent('free:room:leave'); page.value = 'free'; notice.value = '正在离开房间…' }
function closeFreeRoom() {
  openActionDialog({
    kind: 'confirm',
    tone: 'danger',
    title: '关闭自由对战房',
    message: `确认关闭“${currentFreeRoom.value?.name}”吗？房内成员会回到自由对战大厅。`,
    confirmLabel: '确认关闭',
    onConfirm: () => { sendEvent('free:room:close'); page.value = 'free' }
  })
}
function joinFreeSide(side) { sendEvent('free:side:join', { side }) }
function leaveFreeSide() { sendEvent('free:side:leave') }
function toggleFreeReady() {
  if (!isFreeCaptain.value || !myFreeSide.value) return setNotice('只有本队队长可以改变准备状态。')
  const ready = myFreeSide.value === 'A' ? currentFreeRoom.value.readyA : currentFreeRoom.value.readyB
  sendEvent('free:side:ready', { ready: !ready })
}
function startFreeMatch() { sendEvent('free:match:start') }
function toggleReady() {
  if (!myTournamentTeam.value) return setNotice('请先加入或创建一支战队。')
  sendEvent('event:team:ready', { ready: !isMyTournamentMemberReady.value })
}
function renameTournamentTeam() {
  if (!isMyCaptain.value) return
  openActionDialog({
    kind: 'form',
    title: '修改战队名称',
    message: '锁定对阵后仍可改名，比赛树会同步显示新名称。',
    confirmLabel: '保存名称',
    fields: [{ name: 'name', label: '战队名称', type: 'text', value: myTournamentTeam.value.name, maxlength: 14 }],
    onConfirm: ({ name }) => {
      const cleanName = name.trim()
      if ([...cleanName].length < 2 || [...cleanName].length > 14) return '战队名称需要 2–14 个字符。'
      sendEvent('event:team:rename', { name: cleanName })
    }
  })
}
function dissolveTournamentTeam() {
  if (!isMyCaptain.value) return
  if (eventState.value.locked) return setNotice('对阵名单已经锁定。如确需撤销，请先联系管理员解除赛事锁定。', '战队无法解散')
  openActionDialog({
    kind: 'confirm',
    tone: 'danger',
    title: '解散战队',
    message: `确认解散“${myTournamentTeam.value.name}”吗？全部成员都会离开该战队。`,
    confirmLabel: '确认解散',
    onConfirm: () => sendEvent('event:team:dissolve')
  })
}
function generateBracket() { sendEvent('event:admin:generate') }
function unlockEvent() { sendEvent('event:admin:unlock') }
function publishRound() { sendEvent('event:admin:publish') }
function startBracketMatch(matchId) { sendEvent('event:admin:start', { matchId }) }
function sendSpectatorEffect(code) { sendEvent('spectator:effect', { code }) }
function toggleAdminPause() {
  if (demoMode.value) return toggleDemoPause()
  const prefix = matchContext.value === 'FREE' ? 'free:match:' : 'event:admin:'
  sendEvent(`${prefix}${displayState.value.phase === 'PAUSED' ? 'resume' : 'pause'}`)
}
function swapBracketTeams() {
  const { firstTeamId, secondTeamId, reason } = bracketSwap.value
  if (!firstTeamId || !secondTeamId || !reason.trim()) return setNotice('请选择两支战队并填写调整原因。')
  sendEvent('event:admin:swap', { firstTeamId, secondTeamId, reason: reason.trim() })
  bracketSwap.value = { firstTeamId: '', secondTeamId: '', reason: '' }
}

function joinTeam() {
  const send = () => socket.send(JSON.stringify({ type: 'join', employeeNo: employeeNo.value, team: selectedTeam.value }))
  if (!connected.value) connect()
  if (socket?.readyState === WebSocket.OPEN) send()
  else socket?.addEventListener('open', send, { once: true })
}
function returnToLobby() { if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'leave' })) }
function selectTeam(team) {
  const count = team === 'A' ? state.value.teamACount : state.value.teamBCount
  if (count >= 5 && !(joined.value && selectedTeam.value === team)) return setNotice(`${team}组已满员，请选择另一组。`)
  selectedTeam.value = team
  notice.value = ''
}
function joinSelectedTeam() { if (!joined.value) joinTeam() }
function exitSpectator() {
  if (!isSpectating.value) return
  isSpectating.value = false
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'spectator:toggle', active: false, context: 'OFFICIAL' }))
}
function openSpectator() {
  isSpectating.value = !isSpectating.value
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'spectator:toggle', active: isSpectating.value, context: 'OFFICIAL' }))
  setNotice(isSpectating.value
    ? '已选择观战。即使你属于战队，也可以观看其他队伍的比赛。'
    : '已离开观战席。管理员开赛时将留在赛事房等待安排。')
}
function setPointerFlow(event) {
  if (event.target?.closest?.('button, textarea, input, .team-bank, .roster-team')) { releasePointerFlow(); return }
  const time = performance.now()
  const distance = previousPointer ? Math.hypot(event.clientX - previousPointer.x, event.clientY - previousPointer.y) : 0
  const elapsed = previousPointer ? Math.max(1, time - previousPointer.time) : 16
  pendingPointer = { x: event.clientX, y: event.clientY, speed: distance / elapsed }
  previousPointer = { x: event.clientX, y: event.clientY, time }
  if (pointerFrame) return
  pointerFrame = requestAnimationFrame(() => {
    lobbyScene?.setPointer(pendingPointer.x, pendingPointer.y, true)
    lobbyScene?.burstCisdi(pendingPointer.x, pendingPointer.y, pendingPointer.speed)
    pointerFrame = 0
  })
}
function releasePointerFlow() {
  if (pointerFrame) cancelAnimationFrame(pointerFrame)
  pointerFrame = 0
  pendingPointer = undefined
  lobbyScene?.setPointer(0, 0, false)
  previousPointer = undefined
}
function releasePointerWhenLeavingWindow(event) { if (!event.relatedTarget) releasePointerFlow() }
function receive(event) {
  if (event.type === 'joined') { joined.value = true; selectedTeam.value = event.team; employeeNo.value = event.employeeNo || employeeNo.value; sessionPlayerId.value = event.playerId || ''; notice.value = '' }
  if (event.type === 'left') { joined.value = false; sessionPlayerId.value = ''; sentence.value = ''; inputBuffer.value = ''; confirmed.value = 0; playerScore.value = 0; notice.value = '' }
  if (event.type === 'event:state') {
    eventState.value = event
    selectedOfficialEventId.value = event.me?.selectedEventId || event.id || event.events?.[0]?.id || selectedOfficialEventId.value
    if (/^正在(创建|更换)/.test(notice.value)) notice.value = ''
    tournamentTeams.value = event.teams || []
    employeeNo.value = event.me?.employeeNo || employeeNo.value
    myTournamentTeamId.value = event.me?.teamId || null
    isSpectating.value = Boolean(event.me?.spectating)
    const active = (event.rounds || []).flatMap(round => round.matches || []).find(item => item.id === event.activeMatchId)
    const preview = active || event.rounds?.at(-1)?.matches?.find(item => item.status === 'PENDING')
    if (preview) arenaTeamIds.value = [preview.teamAId, preview.teamBId]
  }
  if (event.type === 'free:state') {
    freeState.value = event
    if (event.currentRoom && ['free', 'home'].includes(page.value)) page.value = 'free-room'
    if (!event.currentRoom && page.value === 'free-room') page.value = 'free'
  }
  if (event.type === 'match:role') {
    joined.value = Boolean(event.participant)
    sessionPlayerId.value = event.participant ? eventState.value.me?.sessionId || sessionPlayerId.value : ''
    if (event.team) selectedTeam.value = event.team
    isSpectating.value = Boolean(event.spectator)
    if (event.context) matchContext.value = event.context
    matchController.value = Boolean(event.controller)
    if ((event.participant || event.spectator) && ['PREPARING', 'REGULAR', 'PAUSED', 'OVERTIME', 'REST'].includes(state.value.phase)) page.value = 'match'
  }
  if (event.type === 'match:state') {
    state.value = event
    if (['PREPARING', 'REGULAR', 'PAUSED', 'OVERTIME', 'REST'].includes(event.phase) && (joined.value || isSpectating.value)) page.value = 'match'
  }
  if (event.type === 'spectator:state') isSpectating.value = Boolean(event.active)
  if (event.type === 'spectator:effect') {
    spectatorEffects.value = [...visibleSpectatorEffects.value, { ...event, id: `${event.at}-${event.code}-${Math.random()}`, until: Date.now() + 2600 }].slice(-5)
  }
  if (event.type === 'player:sentence') { sentence.value = event.sentence; inputBuffer.value = event.inputBuffer || ''; lastInputSnapshot = inputBuffer.value; confirmed.value = 0; inputPositionStates.value = event.positionStates || ''; correctionDeadlineAt.value = event.correctionDeadlineAt || 0; correctCombo.value = { count: 0, prefix: 0, at: 0 }; impactRange.value = { start: -1, end: -1, tone: '' } }
  if (event.type === 'player:input-result') { confirmed.value = event.confirmedPrefixLength; playerScore.value = event.playerScore; inputPositionStates.value = event.positionStates || ''; correctionDeadlineAt.value = event.correctionDeadlineAt || 0 }
  if (event.type === 'match:ended') { result.value = event; notice.value = '' }
  if (event.type === 'error') setNotice(event.message, /尚未准备|没有在线成员/.test(event.message) ? '本场暂不能开始' : '操作未完成', 'warning')
}
function updateDemoPlayer() {
  const player = demoState.value.players.find(item => item.id === activePlayerId.value)
  if (!player) return
  const prefix = prefixLength(inputBuffer.value, player.sentence)
  const hasError = inputBuffer.value.length > prefix
  const errorKey = hasError ? `${prefix}:${inputBuffer.value.charAt(prefix)}` : ''
  if (errorKey && errorKey !== demoErrorKey) { player.score -= 2; player.errorCount += 1 }
  demoErrorKey = errorKey
  if (prefix > player.confirmed) player.score += prefix - player.confirmed
  player.confirmed = prefix
  player.hasError = hasError
  player.lastInputAt = Date.now()
  refreshDemoScores()
  confirmed.value = prefix
  playerScore.value = player.score
}
function refreshDemoScores() {
  const teamScores = ['A', 'B'].map(team => demoState.value.players.filter(item => item.team === team).reduce((total, item) => total + item.score, 0))
  demoState.value = { ...demoState.value, teamAScore: teamScores[0], teamBScore: teamScores[1], ropePosition: Math.max(0, Math.min(100, 50 - (teamScores[0] - teamScores[1]))) }
}
function sendInput() {
  if (composing.value || !canType.value) return
  const previousCorrect = matchingCount(lastInputSnapshot, sentence.value)
  const nextCorrect = matchingCount(inputBuffer.value, sentence.value)
  triggerTypingFx(previousCorrect, nextCorrect)
  lastInputSnapshot = inputBuffer.value
  if (demoMode.value) return updateDemoPlayer()
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'input:update', sequence: ++sequence, inputBuffer: inputBuffer.value }))
}
function triggerTypingFx(previousPrefix, prefix) {
  const firstError = [...inputBuffer.value].findIndex((char, index) => char !== [...sentence.value][index])
  const hasError = firstError >= 0
  const completed = inputBuffer.value === sentence.value && Boolean(sentence.value)
  typingFx.value = hasError ? 'fault' : completed ? 'finish' : 'strike'
  if (hasError) {
    correctCombo.value = { count: 0, prefix, at: 0 }
    impactRange.value = { start: firstError, end: Math.min(firstError + 1, sentence.value.length), tone: 'fault' }
  } else if (prefix < previousPrefix) {
    correctCombo.value = { count: 0, prefix, at: 0 }
    impactRange.value = { start: -1, end: -1, tone: '' }
  } else if (prefix > previousPrefix) {
    const count = prefix - previousPrefix
    const tone = count >= 5 ? 'red-strike' : count >= 3 ? 'blue-strike' : ''
    correctCombo.value = { count, prefix, at: performance.now() }
    impactRange.value = tone ? { start: previousPrefix, end: prefix, tone } : { start: -1, end: -1, tone: '' }
  }
  clearTimeout(typingFxTimer)
  typingFxTimer = setTimeout(() => { typingFx.value = ''; impactRange.value = { start: -1, end: -1, tone: '' } }, hasError ? 560 : completed ? 980 : 480)
}
function finishComposition() { composing.value = false; sendInput() }
function queueInput() { requestAnimationFrame(sendInput) }
function sentenceParts(value, correctCount = 0, typed = '') {
  const states = typeof correctCount === 'string' ? correctCount : [...(value || '')].map((_, index) => index < correctCount ? 'c' : index < typed.length ? 'e' : 'p').join('')
  const nextPending = Math.max(0, states.indexOf('p'))
  return [...(value || '')].map((char, index) => ({ char, state: states[index] === 'c' ? 'correct' : states[index] === 'e' ? 'error' : index === nextPending ? 'current' : 'pending', impact: index >= impactRange.value.start && index < impactRange.value.end ? impactRange.value.tone : '' }))
}
function groupGlyphParts(parts) {
  const groups = []
  let opening = []
  for (const item of parts) {
    if (openingLinePunctuation.has(item.char)) { opening.push(item); continue }
    if (closingLinePunctuation.has(item.char)) {
      if (groups.length) groups[groups.length - 1].push(item)
      else opening.push(item)
      continue
    }
    groups.push([...opening, item])
    opening = []
  }
  if (opening.length) {
    if (groups.length) groups[groups.length - 1].push(...opening)
    else groups.push(opening)
  }
  return groups
}
function groupEndsWithPunctuation(group) { return closingLinePunctuation.has(group[group.length - 1]?.char) }
function playerInputWindow(player) {
  const text = [...(player.typedText || player.sentence || '')]
  return text.map((char, index) => ({ char, state: player.positionStates?.[index] === 'e' ? 'error' : player.positionStates?.[index] === 'c' || index < player.confirmed ? 'correct' : 'pending' }))
}
function playerTypedParts(player) {
  return [...(player.typedText || player.sentence || '')].map((char, index) => ({ char, state: player.positionStates?.[index] === 'e' ? 'error' : player.positionStates?.[index] === 'c' || index < player.confirmed ? 'correct' : 'pending' }))
}
function burstFor(player) {
  const burst = recentBursts.value[player.id]
  return burst && now.value < burst.until ? burst : null
}
function visibleTeamPlayers(team) { return (isParticipantView.value ? otherLivePlayers.value : livePlayers.value).filter(player => player.team === team).slice(0, 5) }
function prefixLength(input, target) { let index = 0; while (index < input.length && index < target.length && input.charAt(index) === target.charAt(index)) index += 1; return index }
function matchingCount(input, target) { return [...input].reduce((total, char, index) => total + (char === [...target][index] ? 1 : 0), 0) }
function returnToEvent() {
  if (!canExitMatch.value) return setNotice('参赛成员只能在比赛结束后退出；关闭页面会按掉线处理，队伍将少一人继续比赛。', '比赛仍在进行')
  if (!isParticipantView.value && !displayResult.value) {
    if (matchContext.value === 'FREE') {
      sendEvent('free:room:leave')
      page.value = 'free'
    } else {
      sendEvent('spectator:toggle', { active: false, context: 'OFFICIAL' })
      page.value = 'room'
    }
  } else page.value = matchContext.value === 'FREE' ? 'free-room' : 'room'
  result.value = null; sentence.value = ''; inputBuffer.value = ''; inputPositionStates.value = ''; correctionDeadlineAt.value = 0
}
function matchBackgroundStyleAt(index) { return index === matchBackgroundIndex.value ? matchBackgroundStyle.value : { backgroundImage: `url("${matchBackgrounds[index]}")` } }
function chooseSpectator(playerId) { watchedPlayerId.value = playerId; spectatorMode.value = 'focus' }
function selectDemoRole(role) {
  demoRole.value = role
  spectatorMode.value = role === 'player' ? 'overview' : spectatorMode.value
  inputBuffer.value = ''
  lastInputSnapshot = ''
  correctCombo.value = { count: 0, prefix: 0, at: 0 }
  impactRange.value = { start: -1, end: -1, tone: '' }
  const player = demoState.value.players[0]
  if (role === 'player') {
    player.score = 0
    player.confirmed = 0
    player.errorCount = 0
    player.hasError = false
    refreshDemoScores()
  }
  sentence.value = player.sentence
  confirmed.value = player.confirmed
  playerScore.value = player.score
  demoErrorKey = ''
}
function toggleDemoPause() { demoState.value = { ...demoState.value, phase: demoState.value.phase === 'PAUSED' ? 'REGULAR' : 'PAUSED' } }
function finishDemoMatch() {
  const winner = demoState.value.teamAScore === demoState.value.teamBScore ? 'A' : demoState.value.teamAScore > demoState.value.teamBScore ? 'A' : 'B'
  demoState.value = { ...demoState.value, phase: 'ENDED' }
  demoResult.value = { winner, reason: '管理员演示结算', teamAScore: demoState.value.teamAScore, teamBScore: demoState.value.teamBScore }
}
function advanceDemoMatch() {
  if (!demoMode.value || demoState.value.phase !== 'REGULAR') return
  const candidate = demoState.value.players.find(player => player.id !== 'demo-1' && !player.hasError && player.confirmed < player.sentence.length)
  if (!candidate) return
  const gain = candidate.confirmed % 9 === 0 ? 5 : candidate.confirmed % 5 === 0 ? 3 : 1
  candidate.score += gain
  candidate.confirmed = Math.min(candidate.sentence.length, candidate.confirmed + gain)
  candidate.lastInputAt = Date.now()
  refreshDemoScores()
}
watch(() => livePlayers.value.map(player => `${player.id}:${player.score}`).join('|'), () => {
  const next = { ...recentBursts.value }
  livePlayers.value.forEach(player => {
    const previous = previousPlayerScores.get(player.id)
    const gain = player.score - (previous ?? player.score)
    previousPlayerScores.set(player.id, player.score)
    if (gain >= 3 && !player.hasError) next[player.id] = { gain, tone: gain >= 5 ? 'perfect' : 'good', label: gain >= 5 ? 'PERFECT' : 'GOOD', until: Date.now() + 1300 }
  })
  recentBursts.value = next
})
watch(page, () => requestAnimationFrame(() => window.scrollTo({ top: 0, left: 0, behavior: 'auto' })))
onMounted(() => {
  destroyed = false
  if (demoMode.value) { page.value = 'match'; selectDemoRole(demoRole.value); demoTimer = setInterval(advanceDemoMatch, 1000) }
  else connect()
  lobbyScene = createLobbyScene(flowCanvas.value)
  window.addEventListener('pointermove', setPointerFlow, { passive: true }); window.addEventListener('mouseout', releasePointerWhenLeavingWindow, { passive: true }); window.addEventListener('blur', releasePointerFlow)
  timerId = setInterval(() => { now.value = Date.now() }, 500)
  if (matchBackgrounds.length > 1) matchBackgroundTimer = setInterval(() => { matchBackgroundIndex.value = (matchBackgroundIndex.value + 1) % matchBackgrounds.length }, 40000)
})
onBeforeUnmount(() => { destroyed = true; clearInterval(timerId); clearInterval(demoTimer); clearInterval(matchBackgroundTimer); clearTimeout(reconnectTimer); clearTimeout(typingFxTimer); window.removeEventListener('pointermove', setPointerFlow); window.removeEventListener('mouseout', releasePointerWhenLeavingWindow); window.removeEventListener('blur', releasePointerFlow); cancelAnimationFrame(pointerFrame); lobbyScene?.destroy(); socket?.close() })
</script>

<template>
  <div class="ambient-scene" :class="{ 'match-ambient': page === 'match' }" aria-hidden="true"><div class="scene-backdrop"></div><canvas ref="flowCanvas" class="flow-canvas"></canvas></div>
  <main class="game-shell">
    <header v-if="page !== 'home'" class="event-header">
      <strong v-if="page === 'match'" class="match-header-team team-a">{{ matchTeamAName }}</strong>
      <button v-else class="event-mark mark-button" type="button" @click="returnHome"><span class="mark-rule"></span><span>字力拔河</span></button>
      <div class="event-status" aria-live="polite"><strong>{{ pageStatusLabel }}</strong><span v-if="page === 'match'">{{ remaining }}</span></div>
      <strong v-if="page === 'match'" class="match-header-team team-b">{{ matchTeamBName }}</strong>
      <div v-else class="identity" aria-label="当前用户"><span class="identity-dot" aria-hidden="true"></span><strong>{{ employeeNo }}</strong></div>
    </header>

    <section v-if="page === 'home' && state.phase === 'LOBBY'" class="home-stage" aria-labelledby="home-title">
      <div class="home-user-slot" aria-label="当前用户"><span aria-hidden="true"></span><strong>{{ employeeNo }}</strong></div>
      <header class="home-brand">
        <h1 id="home-title">字力拔河</h1>
        <span class="home-brand-rule" aria-hidden="true"><i></i></span>
        <p>选一种方式，开始今天的键盘对抗</p>
      </header>
      <section class="home-mode-grid" aria-label="游戏模式">
        <article class="mode-card mode-event">
          <div class="mode-card-top"><span class="mode-code">赛</span><em>{{ officialEvents.length }} 场开放</em></div>
          <div><p>官方组织</p><h2>活跃赛事</h2><span>查看官方赛事、组建战队、进入观战席或由管理员主持赛程。</span></div>
          <button type="button" class="primary-action" @click="openEventHub">查看活跃赛事</button>
        </article>
        <article class="mode-card mode-pvp">
          <div class="mode-card-top"><span class="mode-code">VS</span><em>{{ freeRooms.length }} 个房间</em></div>
          <div><p>玩家对战</p><h2>PVP</h2><span>快速单挑，或创建 1–5 人团队房，由房主控制本场流程。</span></div>
          <button type="button" @click="openFreeLobby">进入自由对战</button>
        </article>
        <article class="mode-card mode-pve">
          <div class="mode-card-top"><span class="mode-code">AI</span><em>规则已规划</em></div>
          <div><p>人机训练</p><h2>PVE</h2><span>选择对手机器人和句子难度，随时进行个人训练。</span></div>
          <button type="button" @click="setNotice('PVE 难度选择与机器人输入引擎将在后续阶段开放。', 'PVE 模式说明')">查看模式说明</button>
        </article>
        <article class="mode-card mode-challenge">
          <div class="mode-card-top"><span class="mode-code">06</span><em>每日刷新</em></div>
          <div><p>每日任务</p><h2>挑战模式</h2><span>达到指定分数与正确率后通关，下一关次日 06:00 解锁。</span></div>
          <button type="button" @click="setNotice('每日挑战的题目、分数与正确率门槛将在挑战系统接入后开放。', '挑战模式说明')">查看挑战规则</button>
        </article>
      </section>
    </section>

    <section v-else-if="page === 'events'" class="event-room-stage event-hub-stage" aria-labelledby="event-hub-title">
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

    <section v-else-if="showEventRoom" class="event-room-stage" aria-labelledby="room-title">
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

    <section v-else-if="page === 'free'" class="event-room-stage free-lobby-stage" aria-labelledby="free-lobby-title">
      <button type="button" class="page-back quiet-action" @click="returnHome"><span aria-hidden="true">←</span> 返回主界面</button>
      <div class="room-heading"><div><p class="section-kicker">自由对战 · 所有员工均可创建</p><h1 id="free-lobby-title">临时约战大厅</h1></div><div class="heading-actions"><button type="button" @click="showFreeRoomCreator = !showFreeRoomCreator">{{ showFreeRoomCreator ? '取消创建' : '创建自由对战房' }}</button></div></div>
      <div class="room-status-strip"><span>开放房间 {{ freeRooms.length }} 个</span><span>单挑与团队房并列</span><span>房主主持比赛</span><span class="room-instruction">单挑房每侧 1 人；团队房每侧 1–5 人。进入房间但不加入队伍时即为观战者。</span></div>
      <form v-if="showFreeRoomCreator" class="team-create-form free-create-form" @submit.prevent="createFreeRoom"><label for="free-room-name">房间名称</label><input id="free-room-name" v-model="freeRoomName" maxlength="18" placeholder="例如：午休键盘挑战"><select v-model="freeRoomMode" aria-label="房间模式"><option value="SOLO">单挑房 · 1 对 1</option><option value="TEAM">团队房 · 1–5 对 1–5</option></select><button type="submit">创建并进入</button></form>
      <div v-if="!freeRooms.length" class="free-empty"><strong>现在还没有自由对战房</strong><span>你可以创建第一个单挑房或团队房，然后邀请同事加入。</span><button type="button" class="primary-action" @click="showFreeRoomCreator = true">创建第一个房间</button></div>
      <div v-else class="free-room-grid"><article v-for="room in freeRooms" :key="room.id" class="free-room-card"><div class="free-room-card-head"><span>{{ room.mode === 'SOLO' ? '单挑房' : '团队房' }}</span><strong>{{ room.id }}</strong></div><h2>{{ room.name }}</h2><p>房主 {{ room.owner }} · 房内 {{ room.attendeeCount }} 人</p><div><span>A队 {{ room.teamACount }}</span><i></i><span>B队 {{ room.teamBCount }}</span></div><button type="button" @click="enterFreeRoom(room.id)">{{ room.status === 'RUNNING' ? '进入观战' : '进入房间' }}</button></article></div>
    </section>

    <section v-else-if="page === 'free-room' && currentFreeRoom" class="event-room-stage free-room-stage" aria-labelledby="free-room-title">
      <button type="button" class="page-back quiet-action" :disabled="currentFreeRoom.status === 'RUNNING'" @click="leaveFreeRoom"><span aria-hidden="true">←</span> 离开房间</button>
      <div class="room-heading"><div><p class="section-kicker">{{ currentFreeRoom.mode === 'SOLO' ? '自由单挑房' : '自由团队房' }} · {{ currentFreeRoom.id }}</p><h1 id="free-room-title">{{ currentFreeRoom.name }}</h1></div><div class="heading-actions"><button v-if="isFreeOwner" type="button" class="danger-action" :disabled="currentFreeRoom.status === 'RUNNING'" @click="closeFreeRoom">关闭房间</button></div></div>
      <div class="room-status-strip"><span>房主 {{ currentFreeRoom.owner }}</span><span>{{ currentFreeRoom.mode === 'SOLO' ? '1 对 1' : '每队 1–5 人' }}</span><span>A队 {{ currentFreeRoom.readyA ? '已准备' : '未准备' }}</span><span>B队 {{ currentFreeRoom.readyB ? '已准备' : '未准备' }}</span><span class="room-instruction">{{ myFreeSide ? `你在 ${myFreeSide} 队${isFreeCaptain ? '，是本队队长' : ''}` : '你当前在观战席，可选择一侧加入' }}</span></div>
      <section class="arena-preview free-arena" aria-label="自由对战双方席位">
        <div class="team-map">
          <article class="team-bank team-bank-a selected"><div class="team-bank-head"><span>A组</span><strong>{{ currentFreeRoom.teamA.length }}<small>/ {{ freeRoomLimit }}</small></strong></div><p class="arena-team-name">{{ currentFreeRoom.teamA[0]?.employeeNo ? `${currentFreeRoom.teamA[0].employeeNo} 的队伍` : '等待队长加入' }}</p><div class="seat-row named-seats free-member-seats" :style="{ '--seat-count': freeRoomLimit }"><span v-for="seat in freeRoomLimit" :key="`free-a-${seat}`" class="seat-place"><span class="seat" :class="{ occupied: memberAt(currentFreeRoom.teamA, seat), mine: memberAt(currentFreeRoom.teamA, seat)?.id === eventState.me?.sessionId }"><i></i></span><small>{{ memberLabel(memberAt(currentFreeRoom.teamA, seat)) }}</small></span></div><div class="bank-actions"><button type="button" class="bank-enter" :disabled="currentFreeRoom.status === 'RUNNING' || (myFreeSide !== 'A' && currentFreeRoom.teamA.length >= freeRoomLimit)" @click="joinFreeSide('A')">{{ myFreeSide === 'A' ? '已在 A 队' : '加入 A 队' }}</button><button type="button" class="bank-exit" :disabled="myFreeSide !== 'A' || currentFreeRoom.status === 'RUNNING'" @click="leaveFreeSide">离开队伍</button></div><button v-if="myFreeSide === 'A'" type="button" class="free-ready-button ready-action" :disabled="!isFreeCaptain || currentFreeRoom.status === 'RUNNING'" @click="toggleFreeReady">{{ isFreeCaptain ? (currentFreeRoom.readyA ? '取消准备' : '队长准备') : '等待队长准备' }}</button></article>
          <div class="lobby-divider free-room-control"><p class="arena-guidance">双方队长准备后，由房主确认开始，统一进入 10 秒倒计时。</p><strong class="vs-emblem"><span>VS</span></strong><button v-if="isFreeOwner" type="button" class="primary-action" :disabled="!freeRoomReady || currentFreeRoom.status === 'RUNNING'" @click="startFreeMatch">开始本场</button><span v-else class="waiting-owner">等待房主开赛</span></div>
          <article class="team-bank team-bank-b selected"><div class="team-bank-head"><span>B组</span><strong>{{ currentFreeRoom.teamB.length }}<small>/ {{ freeRoomLimit }}</small></strong></div><p class="arena-team-name">{{ currentFreeRoom.teamB[0]?.employeeNo ? `${currentFreeRoom.teamB[0].employeeNo} 的队伍` : '等待队长加入' }}</p><div class="seat-row named-seats free-member-seats" :style="{ '--seat-count': freeRoomLimit }"><span v-for="seat in freeRoomLimit" :key="`free-b-${seat}`" class="seat-place"><span class="seat" :class="{ occupied: memberAt(currentFreeRoom.teamB, seat), mine: memberAt(currentFreeRoom.teamB, seat)?.id === eventState.me?.sessionId }"><i></i></span><small>{{ memberLabel(memberAt(currentFreeRoom.teamB, seat)) }}</small></span></div><div class="bank-actions"><button type="button" class="bank-enter" :disabled="currentFreeRoom.status === 'RUNNING' || (myFreeSide !== 'B' && currentFreeRoom.teamB.length >= freeRoomLimit)" @click="joinFreeSide('B')">{{ myFreeSide === 'B' ? '已在 B 队' : '加入 B 队' }}</button><button type="button" class="bank-exit" :disabled="myFreeSide !== 'B' || currentFreeRoom.status === 'RUNNING'" @click="leaveFreeSide">离开队伍</button></div><button v-if="myFreeSide === 'B'" type="button" class="free-ready-button ready-action" :disabled="!isFreeCaptain || currentFreeRoom.status === 'RUNNING'" @click="toggleFreeReady">{{ isFreeCaptain ? (currentFreeRoom.readyB ? '取消准备' : '队长准备') : '等待队长准备' }}</button></article>
        </div>
      </section>
      <section class="free-room-notes"><article><span>观战席</span><strong>{{ Math.max(0, currentFreeRoom.attendeeCount - currentFreeRoom.teamA.length - currentFreeRoom.teamB.length) }} 人</strong><p>不加入队伍即可观战；开赛后能查看十人实时输入并发送预设助威。</p></article><article><span>房主控制</span><strong>{{ currentFreeRoom.owner }}</strong><p>房主可开赛、暂停、继续和关闭房间；房主离开后自动移交给最早进入的在线成员。</p></article><article v-if="currentFreeRoom.lastResult"><span>上一局</span><strong>{{ currentFreeRoom.lastResult.winner }} 队获胜</strong><p>A队 {{ currentFreeRoom.lastResult.teamAScore }} : {{ currentFreeRoom.lastResult.teamBScore }} B队</p></article></section>
    </section>

    <section v-else class="match-stage" :class="[{ 'trailing-warning': isTrailingParticipantWarning, 'demo-match-stage': demoMode, 'result-active': displayResult }, leadingTeam ? `leading-${leadingTeam.toLowerCase()}` : 'scores-tied']">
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
  </main>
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
