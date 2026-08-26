import { createRouter, createWebHashHistory } from 'vue-router'
import HomePage from '../views/HomePage.vue'
import EventsPage from '../views/EventsPage.vue'
import EventRoomPage from '../views/EventRoomPage.vue'
import FreeLobbyPage from '../views/FreeLobbyPage.vue'
import FreeRoomPage from '../views/FreeRoomPage.vue'
import PvePage from '../views/PvePage.vue'
import ChallengePage from '../views/ChallengePage.vue'
import MatchPage from '../views/MatchPage.vue'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'home', component: HomePage, meta: { page: 'home' } },
    { path: '/events', name: 'events', component: EventsPage, meta: { page: 'events' } },
    { path: '/events/:eventId', name: 'event-room', component: EventRoomPage, meta: { page: 'room' } },
    { path: '/free', name: 'free-lobby', component: FreeLobbyPage, meta: { page: 'free' } },
    { path: '/free/:roomId', name: 'free-room', component: FreeRoomPage, meta: { page: 'free-room' } },
    { path: '/pve', name: 'pve', component: PvePage, meta: { page: 'pve' } },
    { path: '/challenge', name: 'challenge', component: ChallengePage, meta: { page: 'challenge' } },
    { path: '/match', name: 'match', component: MatchPage, meta: { page: 'match' } },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: () => ({ top: 0, left: 0 }),
})

export default router
