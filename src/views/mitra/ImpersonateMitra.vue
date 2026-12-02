<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from "vue";
import ApiService from "@/service/ApiService";
import { useToastStore } from "@/stores/toast";
import WikuIcon from "@/components/WikuIcon.vue";

const props = defineProps({
  mitra: { type: Object, required: true },
});
const emit = defineEmits(["close"]);

const toast = useToastStore();
const loading = ref(true);
const frameLoading = ref(true);
const iframeSrc = ref("");

const mitraName = computed(() => props.mitra?.name || props.mitra?.user?.name || "Mitra");

async function loadToken() {
  loading.value = true;
  try {
    const res = await ApiService.get("isp/mitra/impersonate", props.mitra.id);
    if (res.data.success && res.data.accessToken) {
      const base = window.location.origin;
      iframeSrc.value = `${base}/dashboard?impersonate=${encodeURIComponent(res.data.accessToken)}`;
    } else {
      toast.error("Gagal", res.data.message || "Gagal login sebagai mitra", 4000);
      emit("close");
    }
  } catch (e) {
    toast.error("Gagal", e.response?.data?.message || e.message, 4000);
    emit("close");
  } finally {
    loading.value = false;
  }
}

function close() {
  emit("close");
}

function onKeydown(e) {
  if (e.key === "Escape") close();
}

onMounted(() => {
  document.body.style.overflow = "hidden";
  document.addEventListener("keydown", onKeydown);
  loadToken();
});

onBeforeUnmount(() => {
  document.body.style.overflow = "";
  document.removeEventListener("keydown", onKeydown);
});
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[9995] flex items-center justify-center p-2 sm:p-4">
      <div class="fixed inset-0 bg-black/60 backdrop-blur-sm" @click="close" />
      <div class="relative flex flex-col w-full max-w-6xl h-[92vh] bg-white dark:bg-[#181818] rounded-lg shadow-xl border border-gray-200 dark:border-[#2a2a2a] overflow-hidden">
        <div class="flex items-center justify-between gap-2 px-3 py-2 border-b border-gray-100 dark:border-[#2a2a2a] flex-shrink-0">
          <div class="flex items-center gap-2 min-w-0">
            <div class="w-6 h-6 rounded bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
              <WikuIcon name="user-cog" size="13" />
            </div>
            <div class="min-w-0 leading-tight">
              <p class="text-xs font-semibold text-gray-900 dark:text-white truncate">Login sebagai {{ mitraName }}</p>
              <p class="text-[10px] text-gray-400 dark:text-[#8e8e8e] truncate">Mode impersonasi mitra</p>
            </div>
          </div>
          <div class="flex items-center gap-1 flex-shrink-0">
            <a
              v-if="iframeSrc"
              :href="iframeSrc"
              target="_blank"
              rel="noopener"
              class="flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-gray-500 dark:text-[#a3a3a3] hover:bg-gray-100 dark:hover:bg-[#222] rounded cursor-pointer"
            >
              <WikuIcon name="external-link" size="12" />
              <span class="hidden sm:inline">Tab Baru</span>
            </a>
            <button @click="close" class="p-1 rounded text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#222] cursor-pointer border-0 bg-transparent">
              <WikuIcon name="x" size="14" />
            </button>
          </div>
        </div>

        <div class="relative flex-1 min-h-0 bg-gray-50 dark:bg-[#111111]">
          <div v-if="loading" class="absolute inset-0 flex items-center justify-center">
            <div class="text-center">
              <WikuIcon name="loader-2" size="26" class="text-primary animate-spin mb-2 mx-auto block" />
              <p class="text-[11px] text-gray-500 dark:text-slate-400">Menyiapkan sesi mitra...</p>
            </div>
          </div>
          <iframe
            v-else-if="iframeSrc"
            :src="iframeSrc"
            class="w-full h-full border-0"
            title="Halaman Mitra"
            @load="frameLoading = false"
          />
          <div v-if="iframeSrc && frameLoading && !loading" class="absolute inset-0 flex items-center justify-center pointer-events-none">
            <WikuIcon name="loader-2" size="24" class="text-primary animate-spin" />
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
