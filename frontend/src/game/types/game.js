export function toGameMatchState(source = {}) {
  return Object.freeze({
    phase: source.phase || 'LOBBY',
    playerCount: Number.isFinite(source.playerCount) ? source.playerCount : 0,
    teamACount: Number.isFinite(source.teamACount) ? source.teamACount : 0,
    teamBCount: Number.isFinite(source.teamBCount) ? source.teamBCount : 0,
    teamAScore: Number.isFinite(source.teamAScore) ? source.teamAScore : 0,
    teamBScore: Number.isFinite(source.teamBScore) ? source.teamBScore : 0,
    scoreDifference: Number.isFinite(source.scoreDifference) ? source.scoreDifference : 0,
    ropePosition: Number.isFinite(source.ropePosition) ? source.ropePosition : 50,
    warning: Boolean(source.warning),
    deadlineAt: source.deadlineAt ?? null,
    players: Object.freeze((source.players || []).map(player => Object.freeze({
      id: player.id,
      employeeNo: player.employeeNo,
      team: player.team,
      sentence: player.sentence,
      confirmed: player.confirmed,
      sentenceLength: player.sentenceLength,
      score: player.score,
      hasError: Boolean(player.hasError),
      errorCount: player.errorCount,
      lastInputAt: player.lastInputAt,
    }))),
  })
}
