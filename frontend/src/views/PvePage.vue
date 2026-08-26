<script setup>
import { useRouter } from 'vue-router'
import PageHeader from '../components/PageHeader.vue'

const router = useRouter()
const difficulties = [
  { code: '01', name: '入门', detail: '节奏平稳，适合熟悉实时计分与纠错规则。', speed: '20–35 字/分' },
  { code: '02', name: '进阶', detail: '速度与准确率并重，机器人会持续施加压力。', speed: '35–55 字/分' },
  { code: '03', name: '极限', detail: '高速度、低容错，面向熟练选手的强度训练。', speed: '55+ 字/分' },
]
</script>

<template>
  <PageHeader />
  <section class="pve-stage" aria-labelledby="pve-title">
    <button type="button" class="page-back" @click="router.push('/')"><span aria-hidden="true">←</span>返回主界面</button>
    <header class="mode-heading">
      <div><p>PVE · 人机训练</p><h1 id="pve-title">选择对手难度</h1></div>
      <span>训练模式正在接入</span>
    </header>
    <div class="difficulty-grid" aria-label="PVE 难度列表">
      <article v-for="item in difficulties" :key="item.code" class="difficulty-card">
        <header><span>{{ item.code }}</span><em>{{ item.speed }}</em></header>
        <h2>{{ item.name }}</h2>
        <p>{{ item.detail }}</p>
        <button type="button" disabled>即将开放</button>
      </article>
    </div>
    <aside class="mode-note"><strong>页面已独立路由化</strong><span>机器人输入引擎接入后，可直接在本页完成难度选择与开局；背景粒子在页面跳转时持续运行。</span></aside>
  </section>
</template>

<style>
.pve-stage { position: relative; z-index: 1; padding: clamp(28px, 5vh, 58px) 0 var(--space-2xl); }
.page-back { display: inline-flex; align-items: center; gap: var(--space-xs); margin-bottom: clamp(28px, 5vh, 52px); padding-inline: var(--space-md); border-color: rgb(183 211 241 / .44); background: rgb(7 14 27 / .82); }.page-back span { color: var(--color-focus); font-family: var(--font-mono); }
.mode-heading { display: flex; align-items: end; justify-content: space-between; gap: var(--space-xl); padding-bottom: var(--space-lg); border-bottom: var(--rule) solid rgb(171 201 235 / .36); }.mode-heading p { margin: 0 0 var(--space-sm); color: var(--color-b); font: 800 var(--text-xs)/1 var(--font-mono); letter-spacing: .13em; }.mode-heading h1 { margin: 0; font: 900 clamp(2.8rem, 6vw, 5.8rem)/.88 var(--font-display); letter-spacing: -.055em; }.mode-heading > span { padding: 9px 12px; border: 1px solid rgb(88 170 255 / .52); border-radius: var(--radius-sm); background: rgb(7 24 43 / .82); color: rgb(202 227 255); font: 800 var(--text-xs)/1 var(--font-mono); white-space: nowrap; }
.difficulty-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-lg); margin-top: clamp(28px, 5vw, 58px); }.difficulty-card { --difficulty-accent: var(--color-b); display: grid; min-height: 320px; padding: clamp(22px, 3vw, 34px); border: 1px solid rgb(145 185 230 / .36); border-radius: var(--radius-lg); background: rgb(9 17 31 / .9); box-shadow: inset 0 1px 0 rgb(255 255 255 / .08), 0 24px 54px rgb(0 0 0 / .24); }.difficulty-card:nth-child(2) { --difficulty-accent: var(--color-warning); }.difficulty-card:nth-child(3) { --difficulty-accent: var(--color-a); }.difficulty-card header { display: flex; align-items: center; justify-content: space-between; gap: var(--space-sm); }.difficulty-card header span { color: var(--difficulty-accent); font: 900 1.35rem/1 var(--font-mono); }.difficulty-card header em { color: var(--color-muted); font: 700 var(--text-xs)/1 var(--font-mono); font-style: normal; }.difficulty-card h2 { margin: auto 0 var(--space-sm); font: 900 clamp(2rem, 3.2vw, 3rem)/1 var(--font-display); }.difficulty-card p { min-height: 4.8em; margin: 0 0 var(--space-lg); color: rgb(199 216 236 / .8); line-height: 1.65; }.difficulty-card button { width: 100%; border-color: color-mix(in oklab, var(--difficulty-accent) 42%, var(--color-line)); color: rgb(224 235 247 / .76); }
.mode-note { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--space-md); margin-top: var(--space-lg); padding: var(--space-md) var(--space-lg); border-left: 3px solid var(--color-b); background: rgb(6 13 25 / .76); }.mode-note strong { color: var(--color-ink); }.mode-note span { color: var(--color-muted); line-height: 1.55; }
@media (max-width: 760px) { .mode-heading { align-items: flex-start; flex-direction: column; }.difficulty-grid { grid-template-columns: 1fr; }.difficulty-card { min-height: 250px; }.mode-note { grid-template-columns: 1fr; } }
</style>
