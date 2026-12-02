<script setup>
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from "vue";
import WikuIcon from "@/components/WikuIcon.vue";

const props = defineProps({
  modelValue: { type: String, default: "" },
  placeholder: { type: String, default: "Pilih Bulan" },
  clearable: { type: Boolean, default: true },
  disabled: { type: Boolean, default: false },
});
const emit = defineEmits(["update:modelValue", "change"]);

const rootRef = ref(null);
const triggerRef = ref(null);
const open = ref(false);
const menuStyle = ref({});
const monthNames = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const monthFull = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

const viewYear = ref(new Date().getFullYear());

function keyOf(y, m) {
  return `${y}-${String(m + 1).padStart(2, "0")}`;
}

watch(
  () => props.modelValue,
  (v) => {
    if (!v) return;
    const [y] = String(v).split("-").map(Number);
    if (y) viewYear.value = y;
  },
  { immediate: true }
);

const displayLabel = computed(() => {
  if (!props.modelValue) return props.placeholder;
  const [y, m] = String(props.modelValue).split("-").map(Number);
  if (!y || !m) return props.placeholder;
  return `${monthFull[m - 1]} ${y}`;
});

function updatePosition() {
  const el = triggerRef.value;
  if (!el) return;
  const r = el.getBoundingClientRect();
  const menuH = 232;
  const spaceBelow = window.innerHeight - r.bottom;
  const openUp = spaceBelow < menuH && r.top > spaceBelow;
  menuStyle.value = {
    position: "fixed",
    left: `${r.left}px`,
    width: `${r.width}px`,
    top: openUp ? "auto" : `${r.bottom + 4}px`,
    bottom: openUp ? `${window.innerHeight - r.top + 4}px` : "auto",
  };
}

async function toggleMenu() {
  if (props.disabled) return;
  open.value = !open.value;
  if (open.value) {
    await nextTick();
    updatePosition();
  }
}

function pick(y, m) {
  emit("update:modelValue", keyOf(y, m));
  emit("change", keyOf(y, m));
  open.value = false;
}

function selectCurrent() {
  const d = new Date();
  pick(d.getFullYear(), d.getMonth());
}

function clear() {
  emit("update:modelValue", "");
  emit("change", "");
  open.value = false;
}

function changeYear(delta) {
  viewYear.value += delta;
}

function onDocClick(e) {
  if (rootRef.value && !rootRef.value.contains(e.target)) open.value = false;
}

function onScrollOrResize() {
  if (open.value) updatePosition();
}

onMounted(() => {
  document.addEventListener("click", onDocClick);
  window.addEventListener("scroll", onScrollOrResize, true);
  window.addEventListener("resize", onScrollOrResize);
});
onUnmounted(() => {
  document.removeEventListener("click", onDocClick);
  window.removeEventListener("scroll", onScrollOrResize, true);
  window.removeEventListener("resize", onScrollOrResize);
});
</script>

<template>
  <div ref="rootRef" class="relative">
    <button
      ref="triggerRef"
      type="button"
      :disabled="disabled"
      @click.stop="toggleMenu"
      class="flex items-center gap-1.5 w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg text-gray-700 dark:text-zinc-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
    >
      <WikuIcon name="calendar" size="13" class="text-gray-400 dark:text-[#878787]" />
      <span class="flex-1 text-left truncate" :class="!modelValue && 'text-gray-400 dark:text-[#878787]'">{{ displayLabel }}</span>
      <WikuIcon v-if="clearable && modelValue && !disabled" name="x" size="12" class="text-gray-400 hover:text-gray-600" @click.stop="clear" />
      <WikuIcon name="chevron-down" size="12" class="text-gray-400" />
    </button>

    <Teleport to="body">
      <div v-if="open" @click.stop :style="menuStyle" class="z-[100] bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626] rounded-lg shadow-lg p-2">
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
              modelValue === keyOf(viewYear, i)
                ? 'bg-primary text-white font-semibold'
                : 'bg-transparent text-gray-600 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222]',
            ]"
            :title="monthFull[i]"
          >
            {{ mn }}
          </button>
        </div>
        <div class="flex items-center justify-between mt-2 pt-2 border-t border-gray-100 dark:border-[#262626]">
          <button type="button" @click="selectCurrent" class="text-[10px] text-primary hover:underline cursor-pointer border-0 bg-transparent">Bulan ini</button>
          <button v-if="modelValue" type="button" @click="clear" class="text-[10px] text-gray-500 dark:text-[#878787] hover:text-gray-700 cursor-pointer border-0 bg-transparent">Reset</button>
        </div>
      </div>
    </Teleport>
  </div>
</template>
