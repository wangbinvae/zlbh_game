<script setup>
import { useRouter } from 'vue-router'
import PageHeader from '../components/PageHeader.vue'

const router = useRouter()
</script>

<template>
  <PageHeader />
  <section class="challenge-stage" aria-labelledby="challenge-title">
    <button type="button" class="page-back" @click="router.push('/')"><span aria-hidden="true">←</span>返回主界面</button>
    <header class="challenge-heading">
      <div><p>DAILY · 06:00 刷新</p><h1 id="challenge-title">今日挑战</h1></div>
      <time datetime="06:00">下一关每日 06:00 解锁</time>
    </header>
    <article class="daily-mission">
      <div class="mission-index"><span>DAY</span><strong>01</strong></div>
      <div class="mission-copy"><p>今日目标</p><h2>稳定推进</h2><span>完成随机句子组，在限时内同时达到分数与正确率门槛。</span></div>
      <dl>
        <div><dt>目标分数</dt><dd>待接入</dd></div>
        <div><dt>最低正确率</dt><dd>待接入</dd></div>
        <div><dt>题目数量</dt><dd>每日随机</dd></div>
      </dl>
      <button type="button" disabled>挑战系统即将开放</button>
    </article>
    <p class="challenge-note">本页已经是独立路由。后续接入每日题目、完成记录与次日解锁规则时，不再修改主界面结构。</p>
  </section>
</template>

<style>
.challenge-stage { position: relative; z-index: 1; padding: clamp(28px, 5vh, 58px) 0 var(--space-2xl); }.page-back { display: inline-flex; align-items: center; gap: var(--space-xs); margin-bottom: clamp(28px, 5vh, 52px); padding-inline: var(--space-md); border-color: rgb(183 211 241 / .44); background: rgb(7 14 27 / .82); }.page-back span { color: var(--color-focus); font-family: var(--font-mono); }
.challenge-heading { display: flex; align-items: end; justify-content: space-between; gap: var(--space-xl); padding-bottom: var(--space-lg); border-bottom: var(--rule) solid rgb(171 201 235 / .36); }.challenge-heading p { margin: 0 0 var(--space-sm); color: var(--color-warning); font: 800 var(--text-xs)/1 var(--font-mono); letter-spacing: .13em; }.challenge-heading h1 { margin: 0; font: 900 clamp(2.8rem, 6vw, 5.8rem)/.88 var(--font-display); letter-spacing: -.055em; }.challenge-heading time { padding: 9px 12px; border: 1px solid rgb(235 189 77 / .44); border-radius: var(--radius-sm); background: rgb(35 27 9 / .76); color: rgb(255 227 157); font: 800 var(--text-xs)/1 var(--font-mono); white-space: nowrap; }
.daily-mission { display: grid; grid-template-columns: auto minmax(220px, 1fr) minmax(310px, 1.2fr); gap: clamp(22px, 4vw, 52px); align-items: center; margin-top: clamp(30px, 6vw, 74px); padding: clamp(28px, 5vw, 62px); border: 1px solid rgb(211 185 111 / .4); border-radius: var(--radius-lg); background: rgb(13 18 28 / .92); box-shadow: inset 0 1px 0 rgb(255 255 255 / .09), 0 28px 64px rgb(0 0 0 / .28); }.mission-index { display: grid; justify-items: center; min-width: 112px; padding-right: clamp(22px, 3vw, 40px); border-right: 1px solid rgb(213 187 111 / .35); }.mission-index span { color: var(--color-muted); font: 800 var(--text-xs)/1 var(--font-mono); letter-spacing: .18em; }.mission-index strong { color: var(--color-warning); font: 900 clamp(4rem, 7vw, 7rem)/.9 var(--font-display); }.mission-copy p { margin: 0 0 var(--space-xs); color: var(--color-warning); font: 800 var(--text-xs)/1 var(--font-mono); letter-spacing: .12em; }.mission-copy h2 { margin: 0 0 var(--space-md); font: 900 clamp(2rem, 3.5vw, 3.4rem)/1 var(--font-display); }.mission-copy span { color: rgb(202 217 235 / .8); line-height: 1.7; }.daily-mission dl { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-sm); margin: 0; }.daily-mission dl div { display: grid; gap: 8px; min-width: 0; padding: 15px 12px; border-top: 2px solid rgb(213 187 111 / .45); background: rgb(5 11 21 / .56); }.daily-mission dt { color: var(--color-muted); font: 700 .68rem/1 var(--font-mono); }.daily-mission dd { margin: 0; color: var(--color-ink); font: 850 1rem/1.3 var(--font-display); }.daily-mission > button { grid-column: 3; width: 100%; border-color: rgb(213 187 111 / .45); }.challenge-note { margin: var(--space-lg) 0 0; padding: var(--space-md) var(--space-lg); border-left: 3px solid var(--color-warning); background: rgb(14 17 22 / .74); color: var(--color-muted); line-height: 1.6; }
@media (max-width: 900px) { .daily-mission { grid-template-columns: auto minmax(0, 1fr); }.daily-mission dl, .daily-mission > button { grid-column: 1 / -1; } }
@media (max-width: 560px) { .challenge-heading { align-items: flex-start; flex-direction: column; }.daily-mission { grid-template-columns: 1fr; }.mission-index { justify-items: start; padding: 0 0 var(--space-lg); border-right: 0; border-bottom: 1px solid rgb(213 187 111 / .35); }.daily-mission dl { grid-template-columns: 1fr; } }
</style>
