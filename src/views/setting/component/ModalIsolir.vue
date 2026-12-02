<script setup>
import { ref, computed } from "vue";
import WikuIcon from "@/components/WikuIcon.vue";
import WDialog from "@/components/ui/WDialog.vue";
import WButton from "@/components/ui/WButton.vue";
import TabIsolirPPPoE from "./TabIsolirPPPoE.vue";
import TabIsolirHotspot from "./TabIsolirHotspot.vue";
import TabIsolirStatic from "./TabIsolirStatic.vue";

const props = defineProps({
  openIsolir: { type: Boolean, default: false },
  vendorCode: { type: String, default: "" },
});
const emit = defineEmits(["update:openIsolir"]);

const visible = computed({
  get: () => props.openIsolir,
  set: (v) => emit("update:openIsolir", v),
});

const isolirUrl = computed(() => `${window.location.origin}/isolir?c=${props.vendorCode || ""}`);

const activeTab = ref("pppoe");
const tabs = [
  { key: "pppoe", label: "PPPoE", desc: "Profile SUSPEND", icon: "users" },
  { key: "hotspot", label: "Hotspot", desc: "MAC random", icon: "wifi" },
  { key: "static", label: "Static IP", desc: "Address-list", icon: "globe" },
];
</script>

<template>
  <WDialog :visible="visible" width="max-w-2xl" @update:visible="visible = $event">
    <template #default>
      <div class="space-y-2.5">
        <!-- Header -->
        <div class="bg-gradient-to-r from-primary to-navy rounded-lg p-3 text-white">
          <div class="flex items-center gap-2.5 mb-2">
            <div class="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center flex-shrink-0">
              <WikuIcon name="wifi" size="16" color="white" />
            </div>
            <div class="min-w-0">
              <h4 class="text-sm font-bold">Tutorial Isolir Pelanggan</h4>
              <p class="text-white/80 text-[11px]">Konfigurasi MikroTik untuk redirect pelanggan terisolir</p>
            </div>
          </div>
          <div class="flex gap-1.5 flex-wrap">
            <span class="bg-white/20 px-2 py-0.5 rounded-full text-[10px] font-medium">MikroTik</span>
            <span class="bg-white/20 px-2 py-0.5 rounded-full text-[10px] font-medium">RouterOS 6 & 7</span>
          </div>
        </div>

        <!-- Tabs -->
        <div class="grid grid-cols-3 gap-1.5">
          <button
            v-for="t in tabs"
            :key="t.key"
            type="button"
            class="bg-white dark:bg-[#181818] border rounded-lg p-2 text-left transition-all cursor-pointer"
            :class="activeTab === t.key ? 'border-primary bg-primary/5' : 'border-gray-200 dark:border-[#333] hover:border-primary/40'"
            @click="activeTab = t.key"
          >
            <WikuIcon :name="t.icon" size="14" :class="activeTab === t.key ? 'text-primary' : 'text-gray-400'" />
            <span class="block font-semibold text-gray-800 dark:text-gray-200 text-xs mt-0.5">{{ t.label }}</span>
            <small class="text-gray-500 text-[10px]">{{ t.desc }}</small>
          </button>
        </div>

        <!-- Content -->
        <div class="bg-gray-50 dark:bg-[#101010] rounded-lg p-2.5 max-h-[50vh] overflow-y-auto">
          <TabIsolirPPPoE v-if="activeTab === 'pppoe'" :isolir-url="isolirUrl" />
          <TabIsolirHotspot v-else-if="activeTab === 'hotspot'" :isolir-url="isolirUrl" />
          <TabIsolirStatic v-else :isolir-url="isolirUrl" />
        </div>
      </div>
    </template>
    <template #footer>
      <div class="flex justify-end">
        <WButton variant="text" @click="visible = false">Tutup</WButton>
      </div>
    </template>
  </WDialog>
</template>
