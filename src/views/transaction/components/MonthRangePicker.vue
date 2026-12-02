<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import WikuIcon from "@/components/WikuIcon.vue";

const props = defineProps({
  modelValue: { type: Array, default: () => [] },
  placeholder: { type: String, default: "Pilih Periode" },
  clearable: { type: Boolean, default: false },
});
const emit = defineEmits(["update:modelValue", "change"]);

const rootRef = ref(null);
const open = ref(false);
const viewYear = ref(new Date().getFullYear());
const monthNames = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const monthFull = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

const selected = computed(() => props.modelValue || []);

function keyOf(y, m) {
  return `${y}-${String(m + 1).padStart(2, "0")}`;
}
function isSelected(y, m) {
  return selected.value.includes(keyOf(y, m));
}
function inRange(y, m) {
  if (selected.value.length < 2) return false;
  const k = keyOf(y, m);
  return k >= selected.value[0] && k <= selected.value[1];
}
function labelOf(k) {
  if (!k) return "";
  const [y, m] = k.split("-").map(Number);
  return `${monthNames[m - 1]} ${y}`;
}
const displayLabel = computed(() => {
  if (!selected.value.length) return props.placeholder;
  if (selected.value.length === 1) return labelOf(selected.value[0]);
  return `${labelOf(selected.value[0])} - ${labelOf(selected.value[selected.value.length - 1])}`;
});

function currentKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function pick(y, m) {
  const key = keyOf(y, m);
  let next;
  if (selected.value.length === 0 || selected.value.length === 2) {
    next = [key];
  } else if (key < selected.value[0]) {
    next = [key];
  } else {
    next = [selected.value[0], key];
  }
  emit("update:modelValue", next);
  emit("change", next);
  if (next.length === 2) open.value = false;
}

function selectCurrent() {
  const next = [currentKey()];
  emit("update:modelValue", next);
  emit("change", next);
  open.value = false;
}

function clear() {
  emit("update:modelValue", []);
  emit("change", []);
  open.value = false;
}

function changeYear(delta) {
  viewYear.value += delta;
}

function onDocClick(e) {
  if (rootRef.value && !rootRef.value.contains(e.target)) open.value = false;
}

onMounted(() => document.addEventListener("click", onDocClick));
onUnmounted(() => document.removeEventListener("click", onDocClick));
</script>

<template>
  <div ref="rootRef" class="relative">
    <button type="button" @click.stop="open = !open" class="flex items-center gap-1.5 px-2 py-0.5 text-[11px] bg-white dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded text-gray-700 dark:text-zinc-300 cursor-pointer min-w-[150px]">
      <WikuIcon name="calendar" size="11" class="text-gray-400 dark:text-[#878787]" />
      <span class="flex-1 text-left truncate" :class="!selected.length && 'text-gray-400 dark:text-[#878787]'">{{ displayLabel }}</span>
      <WikuIcon v-if="clearable && selected.length" name="x" size="11" class="text-gray-400 hover:text-gray-600" @click.stop="clear" />
      <WikuIcon name="chevron-down" size="11" class="text-gray-400" />
    </button>

    <div v-if="open" @click.stop class="absolute left-0 top-full mt-1 z-50 w-64 bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626] rounded-lg shadow-lg p-2">
      <div class="flex items-center justify-between mb-2">
        <button type="button" @click="changeYear(-1)" class="p-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] text-gray-500 dark:text-zinc-400 cursor-pointer border-0 bg-transparent">
          <WikuIcon name="chevron-left" size="12" />
        </button>
        <span class="text-[11px] font-semibold text-gray-800 dark:text-zinc-200">{{ viewYear }}</span>
        <button type="button" @click="changeYear(1)" class="p-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] text-gray-500 dark:text-zinc-400 cursor-pointer border-0 bg-transparent">
          <WikuIcon name="chevron-right" size="12" />
        </button>
      </div>
      <div class="grid grid-cols-3 gap-1">
        <button
          v-for="(mn, i) in monthNames"
          :key="i"
          type="button"
          @click="pick(viewYear, i)"
          :class="[
            'px-2 py-1.5 text-[11px] rounded cursor-pointer border-0',
            isSelected(viewYear, i)
              ? 'bg-primary text-white font-semibold'
              : inRange(viewYear, i)
              ? 'bg-primary/15 text-primary'
              : 'bg-transparent text-gray-600 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222]',
          ]"
          :title="monthFull[i]"
        >
          {{ mn }}
        </button>
      </div>
      <div class="flex items-center justify-between mt-2 pt-2 border-t border-gray-100 dark:border-[#262626]">
        <button type="button" @click="selectCurrent" class="text-[10px] text-primary hover:underline cursor-pointer border-0 bg-transparent">Bulan ini</button>
        <button v-if="selected.length" type="button" @click="clear" class="text-[10px] text-gray-500 dark:text-[#878787] hover:text-gray-700 cursor-pointer border-0 bg-transparent">Reset</button>
      </div>
    </div>
  </div>
</template>
