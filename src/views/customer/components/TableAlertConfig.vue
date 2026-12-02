<script setup>
import { ref, watch, onMounted } from "vue";
import ApiService from "@/service/ApiService";
import WikuIcon from "@/components/WikuIcon.vue";
import { useToastStore } from "@/stores/toast";
import { useConfirmStore } from "@/stores/confirm";
import { useCustomerMonitoringStore } from "@/store/modules/customerMonitoring";

const props = defineProps({ refreshSignal: { type: Number, default: 0 } });
const emit = defineEmits(["edit"]);

const toast = useToastStore();
const confirm = useConfirmStore();
const monitoring = useCustomerMonitoringStore();

const rows = ref([]);
const loading = ref(false);
const page = ref(1);
const pageSize = 10;
const totalRows = ref(0);
const search = ref("");
let searchTimer = null;

const metricIcon = (m) => ({ rx: "arrow-down", tx: "arrow-up", total: "zap", status: "wifi", latency: "clock" }[m] || "info");
const metricClass = (s) => ({
  critical: "bg-red-100 text-red-600 dark:bg-red-500/10 dark:text-red-400",
  warning: "bg-amber-100 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400",
  info: "bg-blue-100 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400",
}[s] || "bg-gray-100 text-gray-600 dark:bg-[#222] dark:text-[#a3a3a3]");
const severityLabel = (s) => ({ critical: "Kritis", warning: "Peringatan", info: "Informasi" }[s] || "Rendah");

function formatBytes(bytes) {
  const b = Number(bytes || 0);
  if (!b) return "0 B";
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(b) / Math.log(1024));
  return `${Math.round((b / Math.pow(1024, i)) * 100) / 100} ${sizes[i]}`;
}

function conditionText(rule) {
  if (rule.metric === "status") return `STATUS ${rule.operator} ${rule.thresholdValue == 1 ? "Online" : "Offline"}`;
  let v = rule.thresholdValue;
  if (["rx", "tx", "total"].includes(rule.metric)) v = formatBytes(v);
  else if (rule.metric === "latency") v = `${v} ms`;
  return `${String(rule.metric).toUpperCase()} ${rule.operator} ${v}`;
}

function durationText(rule) {
  return rule.durationSec ? `Selama ${Math.floor(rule.durationSec / 60)} menit` : "Sekali";
}

async function fetchRules() {
  loading.value = true;
  try {
    const res = await ApiService.query("isp/member/alert_config/list", {
      params: { page: page.value, pageSize, search: search.value || undefined },
    });
    if (res.data?.success) {
      rows.value = res.data.data.rows || [];
      totalRows.value = res.data.data.count || 0;
    }
  } catch {
    rows.value = [];
    totalRows.value = 0;
  } finally {
    loading.value = false;
  }
}

function onSearch() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { page.value = 1; fetchRules(); }, 400);
}

const totalPages = () => Math.max(1, Math.ceil(totalRows.value / pageSize));
function goPage(p) {
  if (p < 1 || p > totalPages()) return;
  page.value = p;
  fetchRules();
}

async function toggleActive(rule) {
  const payload = {
    name: rule.name,
    scope: rule.scope,
    memberIds: (rule.members || []).map((m) => m.memberId),
    recipientIds: (rule.member_alert_recipients || []).map((r) => r.userId),
    memberType: rule.memberType,
    metric: rule.metric,
    operator: rule.operator,
    thresholdValue: rule.thresholdValue,
    thresholdType: rule.thresholdType,
    durationSec: rule.durationSec,
    cooldownSec: rule.cooldownSec,
    isActive: !rule.isActive,
    sendWhatsapp: rule.sendWhatsapp,
    sendEmail: rule.sendEmail,
    severity: rule.severity,
  };
  try {
    const res = await ApiService.put(`isp/member/alert_config/update/${rule.id}`, payload, {
      headers: { "Content-Type": "application/json" },
    });
    if (res.data?.success) {
      rule.isActive = !rule.isActive;
      toast.success("Berhasil", "Status aturan diperbarui", 3000);
    } else {
      toast.error("Gagal", res.data?.message || "Gagal memperbarui", 3000);
    }
  } catch (e) {
    toast.error("Gagal", e.response?.data?.message || "Gagal memperbarui", 3000);
  }
}

function deleteRule(rule) {
  confirm.show({
    title: "Hapus Aturan",
    message: "Yakin ingin menghapus aturan ini?",
    acceptLabel: "Ya, Hapus",
    onAccept: async () => {
      try {
        const res = await ApiService.delete(`isp/member/alert_config/delete/${rule.id}`);
        if (res.data?.success) {
          toast.success("Berhasil", "Aturan berhasil dihapus", 3000);
          fetchRules();
        }
      } catch (e) {
        toast.error("Gagal", e.response?.data?.message || "Gagal menghapus aturan", 3000);
      }
    },
  });
}

watch(() => props.refreshSignal, () => { page.value = 1; fetchRules(); });
onMounted(fetchRules);
</script>

<template>
  <div class="lg:col-span-2 rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] overflow-hidden">
    <div class="p-4 border-b border-gray-100 dark:border-[#2a2a2a] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div>
        <h4 class="text-sm font-semibold text-gray-900 dark:text-white">Aturan Monitoring Aktif</h4>
        <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e]">Sistem memeriksa kondisi ini setiap {{ monitoring.config?.scheduleInterval || 15 }} menit</p>
      </div>
      <div class="flex items-center gap-1.5 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded px-2 py-1">
        <WikuIcon name="search" size="11" class="text-gray-400" />
        <input v-model="search" @input="onSearch" placeholder="Cari aturan..." class="bg-transparent border-0 outline-none text-[11px] text-gray-700 dark:text-zinc-300 placeholder-gray-400 w-40" />
      </div>
    </div>

    <div class="overflow-x-auto">
      <table class="w-full border-collapse">
        <thead>
          <tr class="bg-gray-50 dark:bg-[#151515]">
            <th class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 dark:text-[#8e8e8e] px-4 py-2.5">Nama Aturan</th>
            <th class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 dark:text-[#8e8e8e] px-3 py-2.5">Kondisi</th>
            <th class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 dark:text-[#8e8e8e] px-3 py-2.5">Status</th>
            <th class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 dark:text-[#8e8e8e] px-3 py-2.5">Tingkat</th>
            <th class="text-right text-[10px] font-bold uppercase tracking-wide text-gray-400 dark:text-[#8e8e8e] px-4 py-2.5">Aksi</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading"><td colspan="5" class="px-4 py-6 text-center text-xs text-gray-400">Memuat...</td></tr>
          <tr v-else-if="rows.length === 0"><td colspan="5" class="px-4 py-6 text-center text-xs text-gray-400">Belum ada aturan</td></tr>
          <tr v-for="rule in rows" :key="rule.id" class="border-t border-gray-100 dark:border-[#262626]">
            <td class="px-4 py-3">
              <div class="flex items-center gap-3">
                <div class="w-8 h-8 rounded flex items-center justify-center flex-shrink-0" :class="metricClass(rule.severity)">
                  <WikuIcon :name="metricIcon(rule.metric)" size="14" />
                </div>
                <div>
                  <p class="text-xs font-semibold text-gray-900 dark:text-white">{{ rule.name }}</p>
                  <p class="text-[10px] text-gray-500 dark:text-[#8e8e8e]">{{ rule.scope === 'global' ? 'Global' : 'Pelanggan Tertentu' }}</p>
                </div>
              </div>
            </td>
            <td class="px-3 py-3">
              <div class="text-xs text-gray-700 dark:text-[#a3a3a3]">{{ conditionText(rule) }}</div>
              <div class="text-[10px] text-gray-400">{{ durationText(rule) }}</div>
            </td>
            <td class="px-3 py-3">
              <div class="flex items-center gap-2">
                <button type="button" @click="toggleActive(rule)" class="relative w-8 h-4 rounded-full transition-colors cursor-pointer border-0" :class="rule.isActive ? 'bg-primary' : 'bg-gray-300 dark:bg-slate-600'">
                  <span class="absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white transition-all" :class="rule.isActive ? 'left-[16px]' : 'left-0.5'" />
                </button>
                <span class="text-[10px] text-gray-500">{{ rule.isActive ? 'Aktif' : 'Nonaktif' }}</span>
              </div>
            </td>
            <td class="px-3 py-3">
              <span class="px-1.5 py-0.5 rounded text-[9px] font-semibold" :class="metricClass(rule.severity)">{{ severityLabel(rule.severity) }}</span>
            </td>
            <td class="px-4 py-3">
              <div class="flex items-center justify-end gap-1">
                <button @click="emit('edit', rule)" class="p-1.5 rounded text-gray-500 hover:bg-gray-100 dark:hover:bg-[#222] cursor-pointer border-0 bg-transparent" title="Edit">
                  <WikuIcon name="pencil" size="13" />
                </button>
                <button @click="deleteRule(rule)" class="p-1.5 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 cursor-pointer border-0 bg-transparent" title="Hapus">
                  <WikuIcon name="trash-2" size="13" />
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="flex items-center justify-between px-4 py-2.5 border-t border-gray-100 dark:border-[#2a2a2a] text-[11px] text-gray-500 dark:text-[#8e8e8e]">
      <span>Halaman <b>{{ page }}</b> dari <b>{{ totalPages() }}</b></span>
      <div class="flex items-center gap-1">
        <button @click="goPage(page - 1)" :disabled="page === 1" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 cursor-pointer border-0 bg-transparent">&lsaquo;</button>
        <button @click="goPage(page + 1)" :disabled="page >= totalPages()" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 cursor-pointer border-0 bg-transparent">&rsaquo;</button>
      </div>
    </div>
  </div>
</template>
