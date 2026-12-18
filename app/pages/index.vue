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
        Press Start, then leave the page for a while and come back. On a phone: switch
        to another app or lock the screen for a minute or two. On a computer: switch
        tabs, or block the main thread below.
      </p>
    </header>

    <div class="controls">
      <label class="duration">
        <span>Duration</span>
        <select v-model.number="durationSeconds">
          <option v-for="opt in durationOptions" :key="opt.seconds" :value="opt.seconds">
            {{ opt.label }}
          </option>
        </select>
      </label>

      <button type="button" class="primary" @click="startOrReset">
        {{ running ? 'Reset' : 'Start' }}
      </button>

      <button type="button" class="block" @click="blockMainThread">
        Block main thread for 3 s
      </button>

      <span v-if="lastBlockMs !== null" class="note">
        Last block: {{ Math.round(lastBlockMs) }} ms
      </span>
    </div>

    <!-- Both timers in one row, on every screen size, so they can be compared at a glance. -->
    <div class="timers">
      <NaiveCountdown
        ref="naive"
        :duration-seconds="durationSeconds"
        @started="onNaiveStarted"
        @tick="onNaiveTick"
        @expired="naiveDrift?.onStop()"
        @reset="onNaiveReset"
      />
      <FixedCountdown
        ref="fixed"
        :duration-seconds="durationSeconds"
        @started="onFixedStarted"
        @tick="onFixedTick"
        @expired="fixedDrift?.onStop()"
        @reset="onFixedReset"
      />
    </div>

    <div class="panels">
      <DriftPanel ref="naiveDrift" title="Drift: counting ticks" label="naive" />
      <DriftPanel
        ref="fixedDrift"
        title="Drift: reading the clock"
        label="fixed"
        :show-visibility-log="false"
      />
    </div>
  </main>
</template>

<style scoped>
.page {
  max-width: 1100px;
  margin: 0 auto;
  padding: clamp(1rem, 4vw, 2rem) max(1rem, env(safe-area-inset-right))
    calc(2.5rem + env(safe-area-inset-bottom)) max(1rem, env(safe-area-inset-left));
}
h1 {
  margin: 0;
  font-size: clamp(1.3rem, 5.5vw, 1.6rem);
  line-height: 1.2;
}
.sub {
  margin: 0.5rem 0 0;
  color: #6b7280;
  line-height: 1.5;
}

/* Controls */
.controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
  margin: 1.25rem 0;
}
.duration {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
select,
button {
  /* 16px minimum keeps iOS Safari from zooming in when the select is tapped. */
  font: inherit;
  font-size: 1rem;
  min-height: 44px;
  padding: 0.5rem 0.9rem;
  border: 1px solid #c4c9d2;
  border-radius: 8px;
  background: #fff;
  color: inherit;
  cursor: pointer;
  touch-action: manipulation;
}
button.primary {
  background: #1f2937;
  border-color: #1f2937;
  color: #fff;
  min-width: 6.5rem;
  font-weight: 600;
}
@media (hover: hover) {
  button:hover {
    filter: brightness(0.96);
  }
}
button:active {
  filter: brightness(0.9);
}
.note {
  color: #6b7280;
  font-size: 0.875rem;
}

/* Timers: always two columns */
.timers {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: clamp(0.5rem, 2.5vw, 1.5rem);
}

/* Drift panels: two columns on wide screens, stacked on phones */
.panels {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.5rem;
  margin-top: 1rem;
  align-items: start;
}

@media (max-width: 640px) {
  /* Duration + Start share a row, the block button takes the next one. */
  .duration {
    flex: 1 1 auto;
  }
  .duration select {
    flex: 1;
  }
  button.primary {
    flex: 1 1 auto;
  }
  button.block {
    flex: 1 1 100%;
  }

  /* Keep both timers visible while scrolling through the panels. */
  .timers {
    position: sticky;
    top: 0;
    z-index: 1;
    margin: 0 -1rem;
    padding: 0.5rem 1rem;
    padding-top: max(0.5rem, env(safe-area-inset-top));
    background: rgb(246 247 249 / 0.92);
    backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px);
  }

  .panels {
    grid-template-columns: 1fr;
    gap: 0.75rem;
    margin-top: 0.5rem;
  }
}
</style>
