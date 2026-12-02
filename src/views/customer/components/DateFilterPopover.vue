<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import WikuIcon from "@/components/WikuIcon.vue";

const props = defineProps({
  activeBilling: { type: String, default: "" },
  activeDue: { type: String, default: "" },
  activeSuspend: { type: String, default: "" },
});
const emit = defineEmits(["apply-filter", "reset-filter"]);

const rootRef = ref(null);
const open = ref(false);
const filterType = ref("billingDate");
const startDay = ref(null);
const endDay = ref(null);

const dayOptions = Array.from({ length: 31 }, (_, i) => i + 1);
const endDayOptions = computed(() =>
  dayOptions.filter((d) => !startDay.value || d >= startDay.value)
);

const typeOptions = [
  { name: "Tanggal Tagihan", value: "billingDate" },
  { name: "Tanggal Jatuh Tempo", value: "dueDate" },
  { name: "Tanggal Isolir", value: "suspendDate" },
];

function parsePayload(payload) {
  if (!payload) return { start: null, end: null };
  if (payload.includes("_")) {
    const [start, end] = payload.split("_").map(Number);
    return { start, end };
  }
  return { start: Number(payload), end: Number(payload) };
}

watch(startDay, (v) => {
  if (v && endDay.value && endDay.value < v) endDay.value = v;
});

function toggle() {
  if (open.value) { open.value = false; return; }
  if (props.activeBilling) {
    filterType.value = "billingDate";
    const { start, end } = parsePayload(props.activeBilling);
    startDay.value = start; endDay.value = end;
  } else if (props.activeDue) {
    filterType.value = "dueDate";
    const { start, end } = parsePayload(props.activeDue);
    startDay.value = start; endDay.value = end;
  } else if (props.activeSuspend) {
    filterType.value = "suspendDate";
    const { start, end } = parsePayload(props.activeSuspend);
    startDay.value = start; endDay.value = end;
  } else {
    startDay.value = null; endDay.value = null;
  }
  open.value = true;
}

function applyFilter() {
  emit("apply-filter", { type: filterType.value, startDay: startDay.value, endDay: endDay.value });
  open.value = false;
}
function resetFilter() {
  startDay.value = null;
  endDay.value = null;
  emit("reset-filter");
  open.value = false;
}

const label = computed(() => {
  if (!startDay.value) return "Filter Tagihan";
  const typeLabel = filterType.value === "billingDate" ? "Tagihan" : filterType.value === "dueDate" ? "Jth Tempo" : "Isolir";
  return endDay.value && startDay.value !== endDay.value
    ? `${typeLabel}: Tgl ${startDay.value} - ${endDay.value}`
    : `${typeLabel}: Tgl ${startDay.value}`;
});

function onDocMouseDown(e) {
  if (!open.value) return;
  if (rootRef.value?.contains(e.target)) return;
  if (e.target.closest?.("[data-wselect-menu]")) return;
  open.value = false;
}
onMounted(() => document.addEventListener("mousedown", onDocMouseDown, true));
onUnmounted(() => document.removeEventListener("mousedown", onDocMouseDown, true));
</script>

<template>
  <div ref="rootRef" class="relative inline-flex items-center">
    <button @click="toggle" class="flex items-center gap-1 px-2 py-0.5 text-[11px] bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded hover:bg-gray-200 dark:hover:bg-[#2a2a2a] cursor-pointer">
      <WikuIcon name="calendar" size="11" />
      <span :class="startDay ? 'text-primary font-medium' : ''">{{ label }}</span>
    </button>

    <div v-if="open" class="absolute left-0 top-full mt-1 z-50 w-80 bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626] rounded-2xl shadow-2xl p-4 space-y-4">
      <div class="flex items-center justify-between">
        <span class="text-sm font-bold text-gray-800 dark:text-zinc-200">Filter Rentang Hari</span>
        <WikuIcon name="filter" size="13" class="text-primary" />
      </div>

      <div class="bg-gray-50 dark:bg-[#151515] p-3 rounded-xl border border-gray-100 dark:border-[#262626]">
        <label class="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2 block">Tipe Filter</label>
        <div class="flex flex-col gap-2">
          <label v-for="t in typeOptions" :key="t.value" class="flex items-center gap-2 cursor-pointer">
            <input type="radio" name="dateFilterType" :value="t.value" v-model="filterType" class="w-4 h-4" />
            <span class="text-xs text-gray-600 dark:text-zinc-300">{{ t.name }}</span>
          </label>
        </div>
      </div>

      <div class="bg-gray-50 dark:bg-[#151515] p-3 rounded-xl border border-gray-100 dark:border-[#262626]">
        <div class="flex items-end gap-3">
          <div class="flex-1 space-y-1">
            <label class="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Mulai Tanggal</label>
            <WSelect v-model="startDay" :options="dayOptions" placeholder="Pilih" size="sm" class="w-full" />
          </div>
          <WikuIcon name="arrow-right" size="12" class="text-gray-300 mb-2.5" />
          <div class="flex-1 space-y-1">
            <label class="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Sampai Tanggal</label>
            <WSelect v-model="endDay" :options="endDayOptions" placeholder="Pilih" size="sm" class="w-full" />
          </div>
        </div>
      </div>

      <div class="flex gap-3">
        <button @click="resetFilter" class="flex-1 px-3 py-1.5 text-xs font-medium text-gray-600 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] rounded-lg cursor-pointer border-0 bg-transparent">Reset</button>
        <button @click="applyFilter" class="flex-1 px-3 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-hover rounded-lg cursor-pointer border-0">Terapkan Filter</button>
      </div>
    </div>
  </div>
</template>
