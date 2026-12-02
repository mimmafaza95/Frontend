<script setup>
import { ref } from "vue";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import ApiService from "@/service/ApiService";
import WikuIcon from "@/components/WikuIcon.vue";
import { useToastStore } from "@/stores/toast";

const props = defineProps({ filterParams: { type: Object, default: () => ({}) } });
const emit = defineEmits(["close"]);
const toast = useToastStore();
const loading = ref(false);

async function fetchRows() {
  const res = await ApiService.query("isp/mitra/list", { params: { ...props.filterParams, page: 1, pageSize: 100000 } });
  return res.data?.data?.rows || [];
}

function serviceLabel(t) {
  return t === "hotspot" ? "Hotspot" : t === "ppoe" ? "PPPoE" : t === "static" ? "IP Static" : (t || "-");
}

function statusLabel(r) {
  if (Number(r.status) === 0) return "Suspend";
  if (r.isolir) return "Isolir";
  return "Aktif";
}

function fmtDate(v) {
  if (!v) return "-";
  const d = new Date(v);
  if (isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

async function exportToExcel() {
  loading.value = true;
  try {
    const rows = await fetchRows();
    if (!rows.length) {
      toast.warn("Peringatan", "Tidak ada data mitra untuk diexport", 4000);
      loading.value = false;
      return;
    }
    const excelData = rows.map((r, i) => ({
      "No": i + 1,
      "Nama": r.name || "-",
      "Email": r.email || "-",
      "Kode": r.vendorCode || "-",
      "Telepon": r.whatsappNo || "-",
      "Jumlah Pelanggan": r.memberCount || 0,
      "Service": serviceLabel(r.memberType),
      "Paket": r.vendorPackageName || "-",
      "Harga": r.price || 0,
      "Server": r.routerName || "-",
      "Tanggal Tagihan": r.billingDate || "-",
      "Status": statusLabel(r),
      "Alamat": r.address || "-",
      "Zona Waktu": r.timeZone || "-",
      "Tgl Dibuat": fmtDate(r.createdAt),
    }));

    const ws = XLSX.utils.json_to_sheet(excelData);
    ws["!cols"] = Object.keys(excelData[0]).map((k) => ({
      wch: Math.max(k.length, ...excelData.map((row) => String(row[k] ?? "").length)) + 2,
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Data Mitra");
    const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    saveAs(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `Data_Mitra_${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success("Berhasil", `${rows.length} data mitra berhasil diexport ke Excel`, 4000);
    emit("close");
  } catch (e) {
    toast.error("Gagal", e.response?.data?.message || "Gagal export data mitra", 4000);
  } finally {
    loading.value = false;
  }
}

async function exportToScript() {
  loading.value = true;
  try {
    const rows = await fetchRows();
    if (!rows.length) {
      toast.warn("Peringatan", "Tidak ada data mitra untuk diexport", 4000);
      loading.value = false;
      return;
    }

    const lines = [];
    lines.push("# =============================================");
    lines.push("# MikroTik Script - Tambah Akun Mitra");
    lines.push(`# Generated: ${new Date().toLocaleString("id-ID")}`);
    lines.push(`# Total: ${rows.length} mitra`);
    lines.push("# =============================================");
    lines.push("");

    const ppoe = rows.filter((r) => (r.memberType || "ppoe") === "ppoe");
    const hotspot = rows.filter((r) => r.memberType === "hotspot");
    const staticM = rows.filter((r) => r.memberType === "static");

    if (ppoe.length) {
      lines.push("# PPP Secret (PPPoE) - " + ppoe.length + " mitra", "");
      ppoe.forEach((r) => lines.push(`/ppp secret add name="${r.username || ""}" password="${r.password || ""}" service=pppoe profile="${r.profile || "default"}" comment="${r.name || ""}"`));
      lines.push("");
    }
    if (hotspot.length) {
      lines.push("# Hotspot User - " + hotspot.length + " mitra", "");
      hotspot.forEach((r) => lines.push(`/ip hotspot user add name="${r.username || ""}" password="${r.password || ""}" profile="${r.profile || "default"}" comment="${r.name || ""}"`));
      lines.push("");
    }
    if (staticM.length) {
      lines.push("# Static User - " + staticM.length + " mitra", "");
      staticM.forEach((r) => lines.push(`# Static user: ${r.name || ""} (${r.username || ""}) - Profile: ${r.profile || "default"}`));
      lines.push("");
    }

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    saveAs(blob, `MikroTik_Script_Mitra_${new Date().toISOString().slice(0, 10)}.txt`);
    toast.success("Berhasil", `Script MikroTik berhasil diexport (${ppoe.length} PPPoE, ${hotspot.length} Hotspot)`, 4000);
    emit("close");
  } catch (e) {
    toast.error("Gagal", e.response?.data?.message || "Gagal export script MikroTik", 4000);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[9995] flex items-center justify-center p-3 sm:p-4">
      <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626] rounded-xl shadow-xl w-full max-w-lg max-h-[calc(100dvh-1.5rem)] flex flex-col">
        <div class="flex items-center justify-between px-5 py-3 border-b border-gray-200 dark:border-[#262626] shrink-0">
          <h3 class="text-sm font-bold text-gray-800 dark:text-zinc-200">Export Data Mitra</h3>
          <button @click="emit('close')" class="text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 cursor-pointer"><WikuIcon name="x" size="16" /></button>
        </div>

        <div class="p-5 space-y-3">
          <p class="text-xs text-gray-500 dark:text-gray-400">
            Pilih format export. Data mengikuti filter yang sedang aktif.
          </p>

          <div @click="!loading && exportToExcel()"
            class="flex items-center gap-4 p-4 rounded-xl border border-gray-200 dark:border-slate-700 cursor-pointer transition-all hover:border-green-400 hover:bg-green-50 dark:hover:bg-green-500/10"
            :class="{ 'opacity-50 pointer-events-none': loading }">
            <div class="w-11 h-11 rounded-lg bg-green-100 dark:bg-green-500/20 flex items-center justify-center shrink-0">
              <WikuIcon name="file-spreadsheet" size="20" class="text-green-600 dark:text-green-400" />
            </div>
            <div class="flex-1">
              <p class="font-semibold text-sm text-gray-800 dark:text-zinc-200">Export ke Excel</p>
              <p class="text-[11px] text-gray-500 dark:text-gray-400">Download data mitra format .xlsx</p>
            </div>
            <WikuIcon name="chevron-right" size="16" class="text-gray-400" />
          </div>

          <div @click="!loading && exportToScript()"
            class="flex items-center gap-4 p-4 rounded-xl border border-gray-200 dark:border-slate-700 cursor-pointer transition-all hover:border-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10"
            :class="{ 'opacity-50 pointer-events-none': loading }">
            <div class="w-11 h-11 rounded-lg bg-blue-100 dark:bg-blue-500/20 flex items-center justify-center shrink-0">
              <WikuIcon name="code" size="20" class="text-blue-600 dark:text-blue-400" />
            </div>
            <div class="flex-1">
              <p class="font-semibold text-sm text-gray-800 dark:text-zinc-200">Export Script MikroTik</p>
              <p class="text-[11px] text-gray-500 dark:text-gray-400">Generate script .txt PPP Secret / Hotspot User</p>
            </div>
            <WikuIcon name="chevron-right" size="16" class="text-gray-400" />
          </div>

          <div v-if="loading" class="flex items-center justify-center gap-2 pt-2">
            <WikuIcon name="loader" size="16" class="animate-spin text-primary" />
            <span class="text-xs text-gray-500">Sedang memproses export...</span>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
