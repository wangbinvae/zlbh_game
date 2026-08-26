import { inject, provide } from 'vue'
import { createGameController } from './game-controller'

const gameContextKey = Symbol('typing-tug-game')

export function provideGame() {
  const game = createGameController()
  provide(gameContextKey, game)
  return game
}

export function useGame() {
  const game = inject(gameContextKey)
  if (!game) throw new Error('Game context is only available below App.vue')
  return game
}
