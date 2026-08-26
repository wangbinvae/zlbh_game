import { toGameMatchState } from '../types/game.js'

export class MatchStateSystem {
  constructor() { this.state = toGameMatchState() }

  apply(serverState) {
    this.state = toGameMatchState(serverState)
    return this.state
  }
}
