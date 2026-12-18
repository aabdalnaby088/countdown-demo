<script setup lang="ts">
// Measures how far NaiveCountdown drifts from real time.
// The parent forwards the countdown's events here: onStart / onTick / onReset.

const props = withDefaults(
  defineProps<{
    /** Panel heading. */
    title?: string
    /** Prefix for console lines, so two panels can be told apart. */
    label?: string
    /** Show the visibilitychange log (only one panel needs it). */
    showVisibilityLog?: boolean
  }>(),
  { title: 'Drift', label: 'naive', showVisibilityLog: true },
)

interface VisibilityLogEntry {
  id: number
  at: string
  state: DocumentVisibilityState
  hiddenForMs: number | null
}

// Real start time (wall clock) and countdown duration for the current run.
let startWallMs: number | null = null
let runDurationSeconds = 0
// High-resolution timestamp of the previous tick (or of the start).
let lastTickPerfMs = 0

const running = ref(false)
const realElapsedSeconds = ref(0)
const countdownElapsedSeconds = ref(0)
const ticks = ref(0)
const lastGapMs = ref(0)
const longestGapMs = ref(0)
const driftSeconds = computed(() => realElapsedSeconds.value - countdownElapsedSeconds.value)

// Visibility tracking (browser only; 'unknown' during SSR).
const visibility = ref<DocumentVisibilityState | 'unknown'>('unknown')
const visibilityLog = ref<VisibilityLogEntry[]>([])
let hiddenSincePerfMs: number | null = null
let logId = 0

function onStart(durationSeconds: number) {
  startWallMs = Date.now()
  lastTickPerfMs = performance.now()
  runDurationSeconds = durationSeconds
  running.value = true
  realElapsedSeconds.value = 0
  countdownElapsedSeconds.value = 0
  ticks.value = 0
  lastGapMs.value = 0
  longestGapMs.value = 0
}

function onTick(remaining: number) {
  if (startWallMs === null) return
  const nowPerf = performance.now()
  const gap = nowPerf - lastTickPerfMs
  lastTickPerfMs = nowPerf

  ticks.value += 1
  lastGapMs.value = gap
  longestGapMs.value = Math.max(longestGapMs.value, gap)
  realElapsedSeconds.value = (Date.now() - startWallMs) / 1000
  countdownElapsedSeconds.value = runDurationSeconds - remaining

  console.log(
    `[${props.label} tick ${ticks.value}] gap=${gap.toFixed(1)}ms visibility=${document.visibilityState}`,
  )
}

function onStop() {
  running.value = false
}

function onReset() {
  startWallMs = null
  running.value = false
  realElapsedSeconds.value = 0
  countdownElapsedSeconds.value = 0
  ticks.value = 0
  lastGapMs.value = 0
  longestGapMs.value = 0
}

function handleVisibilityChange() {
  const state = document.visibilityState
  const nowPerf = performance.now()
  let hiddenForMs: number | null = null

  if (state === 'hidden') {
    hiddenSincePerfMs = nowPerf
  } else if (hiddenSincePerfMs !== null) {
    hiddenForMs = nowPerf - hiddenSincePerfMs
    hiddenSincePerfMs = null
  }

  visibility.value = state
  visibilityLog.value = [
    { id: ++logId, at: new Date().toLocaleTimeString(), state, hiddenForMs },
    ...visibilityLog.value,
  ].slice(0, 20)
}

onMounted(() => {
  visibility.value = document.visibilityState
  if (document.visibilityState === 'hidden') hiddenSincePerfMs = performance.now()
  document.addEventListener('visibilitychange', handleVisibilityChange)
})

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', handleVisibilityChange)
})

defineExpose({ onStart, onTick, onStop, onReset })

const fmt = (n: number, digits = 1) => n.toFixed(digits)
</script>

<template>
  <section class="panel">
    <h3>{{ title }}</h3>

    <dl class="stats">
      <dt>Real elapsed</dt>
      <dd>{{ fmt(realElapsedSeconds) }} s</dd>

      <dt>Countdown elapsed</dt>
      <dd>{{ countdownElapsedSeconds }} s</dd>

      <dt>Drift</dt>
      <dd :class="{ warn: driftSeconds >= 1 }">{{ fmt(driftSeconds) }} s</dd>

      <dt>Ticks</dt>
      <dd>{{ ticks }}</dd>

      <dt>Last gap</dt>
      <dd>{{ fmt(lastGapMs, 0) }} ms</dd>

      <dt>Longest gap</dt>
      <dd :class="{ warn: longestGapMs > 1100 }">{{ fmt(longestGapMs, 0) }} ms</dd>

      <dt>Visibility</dt>
      <dd>
        <span class="badge" :class="visibility">{{ visibility }}</span>
      </dd>
    </dl>

    <p v-if="!running && ticks === 0" class="hint">Press Start to begin measuring.</p>

    <template v-if="showVisibilityLog">
      <h4>visibilitychange log</h4>
      <p v-if="visibilityLog.length === 0" class="hint">
        No events yet. Switch to another tab and come back.
      </p>
      <ul v-else class="log">
        <li v-for="entry in visibilityLog" :key="entry.id">
          <span class="ts">{{ entry.at }}</span>
          <span class="badge" :class="entry.state">{{ entry.state }}</span>
          <span v-if="entry.hiddenForMs !== null" class="hidden-for">
            hidden for {{ fmt(entry.hiddenForMs / 1000) }} s
          </span>
        </li>
      </ul>
    </template>
  </section>
</template>

<style scoped>
.panel {
  height: 100%;
  box-sizing: border-box;
  padding: clamp(0.85rem, 3vw, 1rem) clamp(0.9rem, 3.5vw, 1.25rem);
  border: 1px solid #d0d4dc;
  border-radius: 8px;
  background: #fff;
}
h3,
h4 {
  margin: 0 0 0.75rem;
  font-size: 1rem;
  color: #111827;
}
h4 {
  margin-top: 1.25rem;
  font-size: 0.9rem;
}
.stats {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 0.35rem 1.25rem;
  margin: 0;
}
dt {
  color: #6b7280;
}
dd {
  margin: 0;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}
.warn {
  color: #b45309;
}
.badge {
  display: inline-block;
  padding: 0.05rem 0.45rem;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 600;
  background: #e5e7eb;
  color: #374151;
}
.badge.visible {
  background: #dcfce7;
  color: #166534;
}
.badge.hidden {
  background: #fee2e2;
  color: #991b1b;
}
.hint {
  margin: 0.75rem 0 0;
  color: #6b7280;
  font-size: 0.875rem;
}
.log {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: 12rem;
  overflow-y: auto;
  font-size: 0.875rem;
}
.log li {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  align-items: center;
  padding: 0.25rem 0;
  border-bottom: 1px solid #f1f2f4;
}
.ts {
  font-variant-numeric: tabular-nums;
  color: #6b7280;
}
.hidden-for {
  color: #374151;
}
</style>
