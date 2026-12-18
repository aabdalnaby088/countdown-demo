<script setup lang="ts">
// Drift-proof countdown.
//
// The naive version counts ticks and trusts each one to be exactly 1 s apart.
// This version never counts: it stores an absolute deadline once, and every
// update recomputes `remaining` from the clock. A late, throttled or skipped
// timer only delays when the screen refreshes; it can't make the value wrong.
//
// 1. Deadline: Date.now() + duration at start. Date.now() is the wall clock, so it
//    keeps moving while the tab is frozen or the machine sleeps (like the server's
//    clock that really enforces the session).
// 2. Scheduling: a setTimeout that aims for the next whole-second boundary
//    instead of a fixed 1000 ms interval, so errors don't build up.
// 3. Catch-up: on visibilitychange/pageshow it recomputes immediately, so the value
//    is correct the moment the user comes back, without waiting for a throttled timer.

const props = withDefaults(defineProps<{ durationSeconds?: number }>(), {
  durationSeconds: 900,
})

const emit = defineEmits<{
  started: [durationSeconds: number]
  tick: [remaining: number]
  expired: []
  reset: []
}>()

const remaining = ref(props.durationSeconds)
const expired = ref(false)

let deadlineMs: number | null = null
let timeoutId: ReturnType<typeof setTimeout> | null = null
let isMounted = false

function clearTimer() {
  if (timeoutId !== null) {
    clearTimeout(timeoutId)
    timeoutId = null
  }
}

function update() {
  if (deadlineMs === null) return
  clearTimer()

  const msLeft = deadlineMs - Date.now()
  remaining.value = Math.max(0, Math.ceil(msLeft / 1000))
  emit('tick', remaining.value)

  if (msLeft <= 0) {
    deadlineMs = null
    expired.value = true
    emit('expired')
    return
  }

  // Wake up when the displayed second changes, i.e. when msLeft crosses the
  // next multiple of 1000. If this fires late, the next update corrects itself.
  const delay = msLeft % 1000 || 1000
  timeoutId = setTimeout(update, delay)
}

function start() {
  // Timers only ever start in the browser, after mount.
  if (!isMounted) return
  clearTimer()
  expired.value = false
  remaining.value = props.durationSeconds
  deadlineMs = Date.now() + props.durationSeconds * 1000
  emit('started', props.durationSeconds)
  update()
}

function reset() {
  clearTimer()
  deadlineMs = null
  expired.value = false
  remaining.value = props.durationSeconds
  emit('reset')
}

function catchUp() {
  if (document.visibilityState === 'visible') update()
}

watch(() => props.durationSeconds, () => reset())

onMounted(() => {
  isMounted = true
  document.addEventListener('visibilitychange', catchUp)
  window.addEventListener('pageshow', catchUp)
})

onBeforeUnmount(() => {
  isMounted = false
  clearTimer()
  document.removeEventListener('visibilitychange', catchUp)
  window.removeEventListener('pageshow', catchUp)
})

defineExpose({ start, reset })
</script>

<template>
  <div class="countdown" :class="{ expired }">
    <div class="label">Reading the clock: stays right</div>
    <div class="time">
      {{ expired ? 'Session expired' : formatMmss(remaining) }}
    </div>
  </div>
</template>

<style scoped>
.countdown {
  height: 100%;
  box-sizing: border-box;
  padding: clamp(0.75rem, 3vw, 1.25rem);
  border: 1px solid #a7d7b8;
  border-radius: 8px;
  background: #fff;
  text-align: center;
}
.label {
  font-size: clamp(0.65rem, 2.6vw, 0.8rem);
  line-height: 1.3;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #15803d;
}
.time {
  margin-top: 0.35rem;
  font-size: clamp(1.9rem, 9vw, 2.75rem);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: #111827;
}
.expired .time {
  font-size: clamp(1.05rem, 5vw, 1.75rem);
  color: #b91c1c;
}
</style>
