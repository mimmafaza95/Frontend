<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import WikuIcon from '@/components/WikuIcon.vue'

const props = defineProps({
  modelValue: [String, Date, Number],
  placeholder: { type: String, default: 'Pilih tanggal' },
  disabled: Boolean,
  clearable: Boolean,
  icon: { type: String, default: 'calendar' },
  size: { type: String, default: 'sm' },
})

const sizeClass = computed(() => ({
  xs: 'pl-7 pr-7 py-1 text-[11px]',
  sm: 'pl-8 pr-8 py-2 text-xs',
  md: 'pl-9 pr-8 py-2.5 text-sm',
}[props.size] || 'pl-8 pr-8 py-2 text-xs'))

const iconLeft = computed(() => ({ xs: 'left-2', sm: 'left-2.5', md: 'left-3' }[props.size] || 'left-2.5'))
const iconRight = computed(() => ({ xs: 'right-1.5', sm: 'right-2', md: 'right-2.5' }[props.size] || 'right-2'))

const emit = defineEmits(['update:modelValue'])

const open = ref(false)
const viewDate = ref(new Date())
const triggerRef = ref(null)
const menuRef = ref(null)
const menuStyle = ref({})

const monthNames = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

const year = computed(() => viewDate.value.getFullYear())
const month = computed(() => viewDate.value.getMonth())

const daysInMonth = computed(() => new Date(year.value, month.value + 1, 0).getDate())
const firstDay = computed(() => new Date(year.value, month.value, 1).getDay())

const displayValue = computed(() => {
  if (!props.modelValue) return ''
  const d = toDate(props.modelValue)
  if (!d) return ''
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
})

const calendarDays = computed(() => {
  const days = []
  for (let i = 0; i < firstDay.value; i++) days.push(null)
  for (let i = 1; i <= daysInMonth.value; i++) days.push(i)
  return days
})

function toDate(v) {
  if (!v) return null
  if (v instanceof Date) return v
  if (typeof v === 'number') return new Date(v)
  if (typeof v === 'string') {
    const m = v.match(/^(\d{4})-(\d{2})-(\d{2})/)
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    const d = new Date(v)
    if (!isNaN(d.getTime())) return d
  }
  return null
}

function isSelected(d) {
  if (!props.modelValue) return false
  const dt = toDate(props.modelValue)
  if (!dt) return false
  return dt.getDate() === d && dt.getMonth() === month.value && dt.getFullYear() === year.value
}

function isToday(d) {
  const t = new Date()
  return d === t.getDate() && month.value === t.getMonth() && year.value === t.getFullYear()
}

function selectDay(d) {
  const dt = new Date(year.value, month.value, d)
  const formatted = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
  emit('update:modelValue', formatted)
  open.value = false
}

function prevMonth() { viewDate.value = new Date(year.value, month.value - 1, 1) }
function nextMonth() { viewDate.value = new Date(year.value, month.value + 1, 1) }
function prevYear() { viewDate.value = new Date(year.value - 1, month.value, 1) }
function nextYear() { viewDate.value = new Date(year.value + 1, month.value, 1) }

function clearVal() { emit('update:modelValue', null); open.value = false }

function updatePosition() {
  const el = triggerRef.value
  if (!el) return
  const r = el.getBoundingClientRect()
  const maxH = 280
  const spaceBelow = window.innerHeight - r.bottom
  const openUp = spaceBelow < maxH && r.top > spaceBelow
  menuStyle.value = {
    position: 'fixed',
    left: `${r.left}px`,
    width: `${Math.max(r.width, 240)}px`,
    top: openUp ? 'auto' : `${r.bottom + 4}px`,
    bottom: openUp ? `${window.innerHeight - r.top + 4}px` : 'auto',
  }
}

async function toggle() {
  if (props.disabled) return
  open.value = !open.value
  if (open.value) {
    if (props.modelValue) { const d = toDate(props.modelValue); if (d) viewDate.value = new Date(d) }
    await nextTick()
    updatePosition()
  }
}

function onClickOutside(e) {
  if (triggerRef.value && triggerRef.value.contains(e.target)) return
  if (menuRef.value && menuRef.value.contains(e.target)) return
  if (open.value) open.value = false
}

watch(open, (v) => {
  if (v) {
    setTimeout(() => document.addEventListener('click', onClickOutside), 0)
  } else {
    setTimeout(() => document.removeEventListener('click', onClickOutside), 0)
  }
})

onMounted(() => {
  window.addEventListener('scroll', updatePosition, true)
  window.addEventListener('resize', updatePosition)
})

onUnmounted(() => {
  window.removeEventListener('scroll', updatePosition, true)
  window.removeEventListener('resize', updatePosition)
})
</script>

<template>
  <div class="relative w-full">
    <div ref="triggerRef" @click="toggle" class="relative w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 outline-none focus-within:border-primary transition-colors cursor-pointer truncate text-gray-700 dark:text-slate-300" :class="[sizeClass, { 'opacity-50 cursor-not-allowed': disabled, 'text-gray-400': !displayValue }]">
      <span class="block truncate">{{ displayValue || placeholder }}</span>
      <WikuIcon :name="icon" size="13" class="absolute top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" :class="iconLeft" />
      <button v-if="clearable && modelValue" @click.stop="clearVal" class="absolute top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer border-0 bg-transparent p-0 leading-none" :class="iconRight">&times;</button>
      <WikuIcon v-else name="chevron-down" size="13" class="absolute top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" :class="iconRight" />
    </div>

    <Teleport to="body">
      <div
        v-if="open"
        ref="menuRef"
        :style="menuStyle"
        class="z-[10020] bg-white dark:bg-slate-800 rounded-lg shadow-lg border border-gray-200 dark:border-slate-700 overflow-hidden"
        @click.stop
      >
        <div class="flex items-center justify-between px-2 py-1.5 border-b border-gray-100 dark:border-slate-700">
          <button @click="prevYear" class="p-1 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-slate-700 cursor-pointer border-0 bg-transparent"><WikuIcon name="chevrons-left" size="12" /></button>
          <button @click="prevMonth" class="p-1 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-slate-700 cursor-pointer border-0 bg-transparent"><WikuIcon name="chevron-left" size="12" /></button>
          <span class="text-[11px] font-semibold text-gray-700 dark:text-slate-300">{{ monthNames[month] }} {{ year }}</span>
          <button @click="nextMonth" class="p-1 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-slate-700 cursor-pointer border-0 bg-transparent"><WikuIcon name="chevron-right" size="12" /></button>
          <button @click="nextYear" class="p-1 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-slate-700 cursor-pointer border-0 bg-transparent"><WikuIcon name="chevrons-right" size="12" /></button>
        </div>
        <div class="p-1.5">
          <div class="grid grid-cols-7 mb-0.5">
            <div v-for="d in dayNames" :key="d" class="text-center text-[9px] font-bold text-gray-400 py-0.5">{{ d }}</div>
          </div>
          <div class="grid grid-cols-7 gap-0.5">
            <div v-for="(d, i) in calendarDays" :key="i">
              <button v-if="d" @click="selectDay(d)" class="w-full h-7 rounded-md text-[11px] font-medium transition-colors cursor-pointer border-0" :class="isSelected(d) ? 'bg-primary text-white' : isToday(d) ? 'bg-primary/10 text-primary' : 'text-gray-700 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-700'">{{ d }}</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
