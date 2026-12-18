<!-- Intentionally naive. Do not fix. -->
<script setup lang="ts">
// Intentionally naive. Do not fix.
// Assumes every setInterval callback fires exactly 1000 ms after the previous one.
// Browsers do not guarantee that (background-tab throttling, busy main thread),
// so `remaining` drifts away from real time.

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
const expired = computed(() => remaining.value <= 0)

let intervalId: ReturnType<typeof setInterval> | null = null
let isMounted = false

function clearTimer() {
  if (intervalId !== null) {
    clearInterval(intervalId)
    intervalId = null
  }
}

function start() {
  // Timers only ever start in the browser, after mount.
  if (!isMounted) return
  clearTimer()
  remaining.value = props.durationSeconds
  emit('started', props.durationSeconds)

  intervalId = setInterval(() => {
    remaining.value -= 1
    emit('tick', remaining.value)
    if (remaining.value <= 0) {
      clearTimer()
      emit('expired')
    }
  }, 1000)
}

function reset() {
  clearTimer()
  remaining.value = props.durationSeconds
  emit('reset')
}

watch(() => props.durationSeconds, () => reset())

onMounted(() => {
  isMounted = true
})

onBeforeUnmount(() => {
  isMounted = false
  clearTimer()
})

defineExpose({ start, reset })
</script>

<template>
  <div class="countdown" :class="{ expired }">
    <div class="label">Counting ticks: looks right, drifts</div>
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
  border: 1px solid #d0d4dc;
  border-radius: 8px;
  background: #fff;
  text-align: center;
}
.label {
  font-size: clamp(0.65rem, 2.6vw, 0.8rem);
  line-height: 1.3;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #6b7280;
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
