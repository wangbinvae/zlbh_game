import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { createLobbyScene } from '../lobby-scene'

export function createGameController() {

const demoQuery = new URLSearchParams(window.location.search)
const storedEmployeeNo = sessionStorage.getItem('typing-tug-employee-no')
const initialEmployeeNo = demoQuery.get('employeeNo') || storedEmployeeNo || `演示-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
sessionStorage.setItem('typing-tug-employee-no', initialEmployeeNo)
const matchBackgrounds = ['/lobby-flow-background.png']
const demoSentences = ['团队协作，让每一次准确输入都成为推动全队前进的力量。', '清晰目标，能让每一位队员找到节奏并持续稳定发挥。', '准确输入文字与标点，才能保持整支队伍的推进速度。', '冷静观察实时分差，并在关键时刻完成稳定有力的反超。', '彼此配合并保持专注，才能把中央红绳拉向胜利底线。']
const demoPlayers = ['林澄', '杜衡', '程越', '许照', '江屿', '沈遥', '周岩', '陆鸣', '许棠', '顾行']
const photonZones = ['left', 'right', 'top', 'bottom']
const ambientPhotons = Array.from({ length: 48 }, (_, index) => {
  const zone = photonZones[index % photonZones.length]
  const side = zone === 'left' ? 'red' : zone === 'right' ? 'blue' : index % 2 ? 'blue' : 'red'
  const large = index % 11 === 0
  const size = (large ? 8 : 2) + (index * 3) % 5
  const speedIndex = index % 6
  const speed = speedIndex < 2 ? 'fast' : speedIndex < 4 ? 'medium' : 'slow'
  const duration = speed === 'fast' ? 5.2 + ((index * 7) % 24) / 10 : speed === 'medium' ? 9 + ((index * 11) % 36) / 10 : 15 + ((index * 13) % 56) / 10
  const distance = {
    left: [-(58 + (index * 11) % 18), -38 + (index * 29) % 124],
    right: [58 + (index * 11) % 18, -38 + (index * 29) % 124],
    top: [-3 + ((index * 5) % 13) / 2, -(22 + (index * 5) % 18)],
    bottom: [-3 + ((index * 7) % 13) / 2, 88 + (index * 7) % 24]
  }[zone]
  const targetScale = 1.08 + ((index * 7) % 58) / 100
  return {
    id: `ambient-photon-${index}`,
    side,
    zone,
    speed,
    twinkle: index % 3 !== 1,
    large,
    style: {
      '--photon-dx': `${distance[0]}vw`,
      '--photon-dy': `${distance[1]}vh`,
      '--photon-size': `${size}px`,
      '--photon-core-inset': `${(-size * .7).toFixed(1)}px`,
      '--photon-glow': `${(size * (large ? 2.2 : 1.8)).toFixed(1)}px`,
      '--photon-halo': `${(size * (large ? 5.4 : 4)).toFixed(1)}px`,
      '--photon-duration': `${duration.toFixed(1)}s`,
      '--photon-delay': `${-((index * 3.7) % duration).toFixed(1)}s`,
      '--photon-alpha': (.46 + ((index * 17) % 36) / 100).toFixed(2),
      '--photon-start-scale': '.35',
      '--photon-scale': targetScale.toFixed(2),
      '--photon-twinkle-duration': `${(0.9 + ((index * 11) % 9) / 10).toFixed(1)}s`,
      '--photon-twinkle-delay': `${-((index * 7) % 12) / 10}s`
    }
  }
})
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

const router = useRouter()
const route = useRoute()
const page = computed(() => route.meta.page || 'home')
function goToRoute(name, params) { void router.push(params ? { name, params } : { name }) }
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
const pageStatusLabel = computed(() => page.value === 'events' ? '活跃赛事' : page.value === 'room' ? eventStatusLabel.value : page.value === 'free' ? '自由对战大厅' : page.value === 'free-room' ? '自由对战房' : page.value === 'pve' ? 'PVE 人机训练' : page.value === 'challenge' ? '每日挑战' : phaseLabel.value)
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
    if (route.name === 'event-room' && route.params.eventId) socket.send(JSON.stringify({ type: 'event:select', eventId: route.params.eventId }))
    if (route.name === 'free-room' && route.params.roomId) socket.send(JSON.stringify({ type: 'free:room:enter', roomId: route.params.roomId }))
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
  goToRoute('event-room', { eventId: eventId || 'current' })
  notice.value = ''
}
function openEventHub() { goToRoute('events'); notice.value = '' }
function returnHome() { goToRoute('home'); notice.value = '' }
function openFreeLobby() { goToRoute('free-lobby'); notice.value = '' }
function openPve() { goToRoute('pve'); notice.value = '' }
function openChallenge() { goToRoute('challenge'); notice.value = '' }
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
function leaveFreeRoom() { sendEvent('free:room:leave'); goToRoute('free-lobby'); notice.value = '正在离开房间…' }
function closeFreeRoom() {
  openActionDialog({
    kind: 'confirm',
    tone: 'danger',
    title: '关闭自由对战房',
    message: `确认关闭“${currentFreeRoom.value?.name}”吗？房内成员会回到自由对战大厅。`,
    confirmLabel: '确认关闭',
    onConfirm: () => { sendEvent('free:room:close'); goToRoute('free-lobby') }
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
    if (event.currentRoom && ['free', 'home'].includes(page.value)) goToRoute('free-room', { roomId: event.currentRoom.id })
    if (!event.currentRoom && page.value === 'free-room') goToRoute('free-lobby')
  }
  if (event.type === 'match:role') {
    joined.value = Boolean(event.participant)
    sessionPlayerId.value = event.participant ? eventState.value.me?.sessionId || sessionPlayerId.value : ''
    if (event.team) selectedTeam.value = event.team
    isSpectating.value = Boolean(event.spectator)
    if (event.context) matchContext.value = event.context
    matchController.value = Boolean(event.controller)
    if ((event.participant || event.spectator) && ['PREPARING', 'REGULAR', 'PAUSED', 'OVERTIME', 'REST'].includes(state.value.phase)) goToRoute('match')
  }
  if (event.type === 'match:state') {
    state.value = event
    if (['PREPARING', 'REGULAR', 'PAUSED', 'OVERTIME', 'REST'].includes(event.phase) && (joined.value || isSpectating.value)) goToRoute('match')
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
      goToRoute('free-lobby')
    } else {
      sendEvent('spectator:toggle', { active: false, context: 'OFFICIAL' })
      goToRoute('event-room', { eventId: selectedOfficialEventId.value || eventState.value.id || 'current' })
    }
  } else if (matchContext.value === 'FREE') {
    goToRoute('free-room', { roomId: currentFreeRoom.value?.id || 'current' })
  } else {
    goToRoute('event-room', { eventId: selectedOfficialEventId.value || eventState.value.id || 'current' })
  }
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
  if (demoMode.value) { void router.replace({ name: 'match' }); selectDemoRole(demoRole.value); demoTimer = setInterval(advanceDemoMatch, 1000) }
  else connect()
  lobbyScene = createLobbyScene(flowCanvas.value)
  window.addEventListener('pointermove', setPointerFlow, { passive: true }); window.addEventListener('mouseout', releasePointerWhenLeavingWindow, { passive: true }); window.addEventListener('blur', releasePointerFlow)
  timerId = setInterval(() => { now.value = Date.now() }, 500)
  if (matchBackgrounds.length > 1) matchBackgroundTimer = setInterval(() => { matchBackgroundIndex.value = (matchBackgroundIndex.value + 1) % matchBackgrounds.length }, 40000)
})
onBeforeUnmount(() => { destroyed = true; clearInterval(timerId); clearInterval(demoTimer); clearInterval(matchBackgroundTimer); clearTimeout(reconnectTimer); clearTimeout(typingFxTimer); window.removeEventListener('pointermove', setPointerFlow); window.removeEventListener('mouseout', releasePointerWhenLeavingWindow); window.removeEventListener('blur', releasePointerFlow); cancelAnimationFrame(pointerFrame); lobbyScene?.destroy(); socket?.close() })

  const shell = { page, flowCanvas, ambientPhotons }
  const header = { page, matchTeamAName, matchTeamBName, pageStatusLabel, remaining, employeeNo, returnHome }
  const dialog = { actionDialog, dialogPanel, closeActionDialog, submitActionDialog }
  const home = { employeeNo, officialEvents, freeRooms, openEventHub, openFreeLobby, openPve, openChallenge }
  const events = { isEventAdmin, officialEvents, selectedOfficialEvent, showEventCreator, eventActionMode, eventName, selectOfficialEvent, openEventEditor, submitOfficialEvent, enterEvent, formatEventDate, returnHome }
  const eventRoom = { eventState, eventStatusLabel, readyTeams, myTournamentTeam, eventRoomTab, previewMatch, previewRoundLabel, arenaA, arenaB, memberAt, memberLabel, myTournamentTeamId, isMyTournamentMemberReady, toggleReady, previewTeamsReady, previewRound, startBracketMatch, isSpectating, openSpectator, isEventAdmin, currentEventRound, roundStageLabel, generateBracket, publishRound, unlockEvent, bracketTreeRounds, bracketFinalRound, bracketTeam, bracketSwap, currentRoundMatches, swapBracketTeams, showTeamCreator, isMyCaptain, teamName, createTournamentTeam, tournamentTeams, orderedTournamentTeams, leaveTournamentTeam, renameTournamentTeam, dissolveTournamentTeam, joinTournamentTeam, openEventHub }
  const freeLobby = { returnHome, freeRooms, showFreeRoomCreator, freeRoomName, freeRoomMode, createFreeRoom, enterFreeRoom }
  const freeRoom = { currentFreeRoom, leaveFreeRoom, isFreeOwner, closeFreeRoom, myFreeSide, isFreeCaptain, freeRoomLimit, memberAt, eventState, memberLabel, joinFreeSide, leaveFreeSide, toggleFreeReady, freeRoomReady, startFreeMatch }
  const match = { isTrailingParticipantWarning, demoMode, displayResult, leadingTeam, matchBackgrounds, matchBackgroundIndex, matchBackgroundStyleAt, canExitMatch, returnToEvent, isParticipantView, displayState, demoRole, selectDemoRole, spectatorMode, focusedPlayer, showMatchControls, matchContext, toggleAdminPause, visibleTeamPlayers, now, burstFor, activePlayerId, watchedPlayerId, chooseSpectator, playerInputWindow, groupGlyphParts, groupEndsWithPunctuation, matchTeamAName, matchTeamBName, scoreDifference, scoreGapLabel, knotShift, visibleSpectatorEffects, resultSides, winnerLabel, sendSpectatorEffect, playerTypedParts, typingFx, selectedTeam, inputHasError, playerScore, targetLineGroups, sentence, inputBuffer, canType, sendInput, queueInput, composing, finishComposition, correctionRemaining, confirmed, openingCountdownLabel }

  return { shell, header, dialog, home, events, eventRoom, freeLobby, freeRoom, match }

}
