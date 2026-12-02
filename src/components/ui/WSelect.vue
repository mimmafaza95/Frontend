<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import WikuIcon from '@/components/WikuIcon.vue'

const props = defineProps({
  modelValue: { default: null },
  options: { type: Array, default: () => [] },
  optionLabel: { type: [String, Function], default: 'label' },
  optionValue: { type: [String, Function], default: 'value' },
  placeholder: { type: String, default: 'Pilih...' },
  disabled: Boolean,
  clearable: Boolean,
  searchable: { type: Boolean, default: true },
  error: Boolean,
  size: { type: String, default: 'sm' },
})

const emit = defineEmits(['update:modelValue', 'change'])

const open = ref(false)
const query = ref('')
const highlighted = ref(-1)
const inputRef = ref(null)
const menuRef = ref(null)
const menuStyle = ref({})

const sizeClass = computed(() => {
  if (props.size === 'xs') return 'px-2 py-1 text-[11px]'
  if (props.size === 'md') return 'px-3 py-2.5 text-sm'
  return 'px-3 py-2 text-xs'
})

function labelOf(opt) {
  if (opt == null) return ''
  if (typeof opt === 'object') {
    const l = typeof props.optionLabel === 'function' ? props.optionLabel(opt) : opt[props.optionLabel]
    if (l != null) return String(l)
    const v = typeof props.optionValue === 'function' ? props.optionValue(opt) : opt[props.optionValue]
    return v != null ? String(v) : ''
  }
  return String(opt)
}

function valueOf(opt) {
  if (opt == null) return null
  if (typeof opt === 'object') {
    return typeof props.optionValue === 'function' ? props.optionValue(opt) : opt[props.optionValue]
  }
  return opt
}

function isSelected(opt) {
  const v = valueOf(opt)
  if (v === props.modelValue) return true
  if (v != null && props.modelValue != null && typeof v !== 'object' && typeof props.modelValue !== 'object') {
    return String(v) === String(props.modelValue)
  }
  return false
}

const selectedOption = computed(() => props.options.find(o => isSelected(o)) ?? null)

const hasValue = computed(() => props.modelValue !== null && props.modelValue !== undefined && props.modelValue !== '')

const filtered = computed(() => {
  if (!props.searchable) return props.options
  const q = query.value.trim().toLowerCase()
  if (!q) return props.options
  if (selectedOption.value && labelOf(selectedOption.value).toLowerCase() === q) return props.options
  return props.options.filter(o => labelOf(o).toLowerCase().includes(q))
})

function syncLabel() {
  if (!open.value) query.value = selectedOption.value ? labelOf(selectedOption.value) : ''
}

watch(() => props.modelValue, syncLabel, { immediate: true })
watch(() => props.options, syncLabel)

function updatePosition() {
  const el = inputRef.value
  if (!el) return
  const r = el.getBoundingClientRect()
  const maxH = 256
  const spaceBelow = window.innerHeight - r.bottom
  const openUp = spaceBelow < maxH && r.top > spaceBelow
  menuStyle.value = {
    position: 'fixed',
    left: `${r.left}px`,
    width: `${r.width}px`,
    top: openUp ? 'auto' : `${r.bottom + 4}px`,
    bottom: openUp ? `${window.innerHeight - r.top + 4}px` : 'auto',
  }
}

async function openMenu() {
  if (props.disabled) return
  open.value = true
  highlighted.value = selectedOption.value ? filtered.value.indexOf(selectedOption.value) : -1
  if (props.searchable) query.value = ''
  await nextTick()
  updatePosition()
}

function closeMenu() {
  open.value = false
  highlighted.value = -1
  syncLabel()
}

function toggle() {
  if (open.value) closeMenu()
  else openMenu()
}

function onInput() {
  if (!open.value) openMenu()
  highlighted.value = -1
  updatePosition()
}

function choose(opt) {
  const val = valueOf(opt)
  emit('update:modelValue', val)
  emit('change', val)
  open.value = false
  highlighted.value = -1
  query.value = labelOf(opt)
}

function clear() {
  emit('update:modelValue', null)
  emit('change', null)
  open.value = false
  highlighted.value = -1
  query.value = ''
}

function move(dir) {
  if (!open.value) { openMenu(); return }
  const len = filtered.value.length
  if (!len) return
  highlighted.value = (highlighted.value + dir + len) % len
}

function chooseHighlighted() {
  if (open.value && highlighted.value >= 0 && filtered.value[highlighted.value]) {
    choose(filtered.value[highlighted.value])
  }
}

function onClickOutside(e) {
  if (inputRef.value && inputRef.value.parentElement?.contains(e.target)) return
  if (menuRef.value && menuRef.value.contains(e.target)) return
  if (open.value) closeMenu()
}

function onScroll() {
  if (open.value) updatePosition()
}

onMounted(() => {
  document.addEventListener('click', onClickOutside)
  window.addEventListener('scroll', onScroll, true)
  window.addEventListener('resize', onScroll)
})

onUnmounted(() => {
  document.removeEventListener('click', onClickOutside)
  window.removeEventListener('scroll', onScroll, true)
  window.removeEventListener('resize', onScroll)
})
</script>

<template>
  <div class="relative">
    <div class="relative">
      <input
        ref="inputRef"
        v-model="query"
        :disabled="disabled"
        :readonly="!searchable"
        :placeholder="placeholder"
        autocomplete="off"
        @focus="openMenu"
        @input="onInput"
        @keydown.down.prevent="move(1)"
        @keydown.up.prevent="move(-1)"
        @keydown.enter.prevent="chooseHighlighted"
        @keydown.esc="closeMenu"
        class="w-full rounded-lg border bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-300 outline-none focus:border-primary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        :class="[sizeClass, error ? 'border-red-400' : 'border-gray-300 dark:border-slate-700']"
      />
      <button
        v-if="clearable && hasValue"
        type="button"
        tabindex="-1"
        @mousedown.prevent="clear"
        class="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 cursor-pointer"
      >
        <WikuIcon name="x" size="13" />
      </button>
      <WikuIcon v-else name="chevron-down" size="14" class="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
    </div>

    <Teleport to="body">
      <div
        v-if="open"
        ref="menuRef"
        data-wselect-menu
        :style="menuStyle"
        class="z-[10000] bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg shadow-lg max-h-64 overflow-y-auto py-1"
      >
        <button
          v-for="(opt, i) in filtered"
          :key="i"
          type="button"
          @mouseenter="highlighted = i"
          @click="choose(opt)"
          class="w-full text-left px-3 py-1.5 text-xs border-0 bg-transparent cursor-pointer truncate transition-colors"
          :class="[
            isSelected(opt) ? 'text-primary font-medium' : 'text-gray-700 dark:text-slate-300',
            highlighted === i ? 'bg-gray-100 dark:bg-slate-700' : 'hover:bg-gray-50 dark:hover:bg-slate-700'
          ]"
        >
          {{ labelOf(opt) }}
        </button>
        <div v-if="!filtered.length" class="px-3 py-2 text-xs text-gray-400 dark:text-[#878787]">Tidak ada data</div>
      </div>
    </Teleport>
  </div>
</template>
