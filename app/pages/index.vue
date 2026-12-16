<script setup lang="ts">
import NaiveCountdown from '~/components/NaiveCountdown.vue'
import FixedCountdown from '~/components/FixedCountdown.vue'
import DriftPanel from '~/components/DriftPanel.vue'

const durationOptions = [
  { label: '2 min', seconds: 120 },
  { label: '15 min', seconds: 900 },
]

const durationSeconds = ref(120)
const running = ref(false)
const lastBlockMs = ref<number | null>(null)

const naive = useTemplateRef<InstanceType<typeof NaiveCountdown>>('naive')
const fixed = useTemplateRef<InstanceType<typeof FixedCountdown>>('fixed')
const naiveDrift = useTemplateRef<InstanceType<typeof DriftPanel>>('naiveDrift')
const fixedDrift = useTemplateRef<InstanceType<typeof DriftPanel>>('fixedDrift')

// Latest remaining seconds of each countdown, for the tab title (null = not running).
const naiveRemaining = ref<number | null>(null)
const fixedRemaining = ref<number | null>(null)

let originalTitle = ''

function updateTitle() {
  if (!import.meta.client) return
  if (naiveRemaining.value === null && fixedRemaining.value === null) {
    document.title = originalTitle
    return
  }
  const show = (s: number | null) => (s === null ? '--:--' : s > 0 ? formatMmss(s) : 'exp')
  document.title = `N ${show(naiveRemaining.value)} | F ${show(fixedRemaining.value)}`
}

// Naive side
function onNaiveStarted(seconds: number) {
  running.value = true
  naiveRemaining.value = seconds
  naiveDrift.value?.onStart(seconds)
  updateTitle()
}
function onNaiveTick(remaining: number) {
  naiveRemaining.value = remaining
  naiveDrift.value?.onTick(remaining)
  updateTitle()
}
function onNaiveReset() {
  naiveRemaining.value = null
  naiveDrift.value?.onReset()
  updateTitle()
}

// Fixed side
function onFixedStarted(seconds: number) {
  running.value = true
  fixedRemaining.value = seconds
  fixedDrift.value?.onStart(seconds)
  updateTitle()
}
function onFixedTick(remaining: number) {
  fixedRemaining.value = remaining
  fixedDrift.value?.onTick(remaining)
  updateTitle()
}
function onFixedReset() {
  fixedRemaining.value = null
  fixedDrift.value?.onReset()
  updateTitle()
}

function startOrReset() {
  if (!running.value) {
    // Start both in the same task so they share the same real start time.
    naive.value?.start()
    fixed.value?.start()
  } else {
    naive.value?.reset()
    fixed.value?.reset()
    running.value = false
  }
}

// A duration change resets both countdowns (their own watchers emit `reset`).
watch(durationSeconds, () => {
  running.value = false
})

function blockMainThread() {
  const t0 = performance.now()
  const end = t0 + 3000
  // Busy loop: nothing else (timers, rendering, input) can run until it ends.
  while (performance.now() < end) {
    /* spin */
  }
  lastBlockMs.value = performance.now() - t0
}

onMounted(() => {
  originalTitle = document.title
})

onBeforeUnmount(() => {
  setTitle(originalTitle)
})
</script>

<template>
  <main class="page">
    <header>
      <h1>Session-timeout drift demo</h1>
      <p class="sub">
        Start the countdown, then switch tabs or block the main thread and watch the
        drift grow. Open DevTools to see one console line per tick.
      </p>
    </header>

    <div class="controls">
      <label>
        Duration
        <select v-model.number="durationSeconds">
          <option v-for="opt in durationOptions" :key="opt.seconds" :value="opt.seconds">
            {{ opt.label }}
          </option>
        </select>
      </label>

      <button type="button" class="primary" @click="startOrReset">
        {{ running ? 'Reset' : 'Start' }}
      </button>

      <button type="button" @click="blockMainThread">Block main thread for 3 s</button>

      <span v-if="lastBlockMs !== null" class="note">
        Last block: {{ Math.round(lastBlockMs) }} ms
      </span>
    </div>

    <div class="columns">
      <div class="column">
        <NaiveCountdown
          ref="naive"
          :duration-seconds="durationSeconds"
          @started="onNaiveStarted"
          @tick="onNaiveTick"
          @expired="naiveDrift?.onStop()"
          @reset="onNaiveReset"
        />
        <DriftPanel ref="naiveDrift" label="naive" />
      </div>

      <div class="column">
        <FixedCountdown
          ref="fixed"
          :duration-seconds="durationSeconds"
          @started="onFixedStarted"
          @tick="onFixedTick"
          @expired="fixedDrift?.onStop()"
          @reset="onFixedReset"
        />
        <DriftPanel ref="fixedDrift" label="fixed" :show-visibility-log="false" />
      </div>
    </div>
  </main>
</template>

<style scoped>
.page {
  max-width: 1100px;
  margin: 0 auto;
  padding: 2rem 1.25rem 3rem;
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  color: #1f2937;
}
h1 {
  margin: 0;
  font-size: 1.6rem;
}
.sub {
  margin: 0.4rem 0 0;
  color: #6b7280;
}
.controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
  margin: 1.5rem 0;
}
label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
select,
button {
  font: inherit;
  padding: 0.45rem 0.8rem;
  border: 1px solid #c4c9d2;
  border-radius: 6px;
  background: #fff;
  cursor: pointer;
}
button.primary {
  background: #1f2937;
  border-color: #1f2937;
  color: #fff;
  min-width: 6rem;
}
button:hover {
  filter: brightness(0.96);
}
.note {
  color: #6b7280;
  font-size: 0.875rem;
}
.columns {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.5rem;
  align-items: start;
}
@media (max-width: 760px) {
  .columns {
    grid-template-columns: 1fr;
  }
}
</style>
