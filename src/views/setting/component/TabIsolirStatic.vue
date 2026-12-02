<script setup>
import WikuIcon from "@/components/WikuIcon.vue";
import { useToastStore } from "@/stores/toast";
import { copyText } from "@/service/Helper";

const toast = useToastStore();

const commands = {
  firewall: `/ip firewall filter
add action=accept chain=forward src-address-list=SUSPEND-LIST dst-address=203.194.112.96 comment="Allow Isolir Page"
add action=drop chain=forward src-address-list=SUSPEND-LIST comment="Block Internet - Isolir"`,
  nat: `/ip firewall nat
add chain=dstnat action=dst-nat to-addresses=203.194.112.96 to-ports=80 protocol=tcp dst-port=80 src-address-list=SUSPEND-LIST comment="Redirect Isolir"`,
};

function copy(txt) {
  copyText(txt).then(() => toast.success("Berhasil", "Disalin ke clipboard"));
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex gap-3 p-4 bg-primary/5 border border-primary/20 rounded-lg">
      <WikuIcon name="info" size="18" class="text-primary flex-shrink-0 mt-0.5" />
      <div>
        <strong class="text-gray-800 dark:text-gray-200">Cara Kerja Static IP Isolir</strong>
        <p class="text-xs text-gray-600 dark:text-gray-400 mt-1">Saat pelanggan di-isolir, sistem otomatis menambahkan IP ke address-list <code class="bg-white dark:bg-[#222] px-1.5 py-0.5 rounded text-primary text-[11px]">SUSPEND-LIST</code>. Anda cukup membuat firewall rules sekali.</p>
      </div>
    </div>

    <div class="bg-white dark:bg-[#151515] rounded-lg border border-gray-100 dark:border-slate-800 p-4">
      <h6 class="font-semibold mb-3 text-gray-800 dark:text-gray-200">Alur Isolir Static IP</h6>
      <div class="flex items-center gap-2 flex-wrap text-xs">
        <span class="bg-primary text-white px-3 py-1.5 rounded-md">Isolir</span>
        <WikuIcon name="arrow-right" size="14" class="text-gray-400" />
        <span class="bg-amber-100 text-amber-800 px-3 py-1.5 rounded-md">IP → SUSPEND-LIST</span>
        <WikuIcon name="arrow-right" size="14" class="text-gray-400" />
        <span class="bg-red-100 text-red-800 px-3 py-1.5 rounded-md">Firewall blokir</span>
        <WikuIcon name="arrow-right" size="14" class="text-gray-400" />
        <span class="bg-green-100 text-green-800 px-3 py-1.5 rounded-md">Redirect isolir</span>
      </div>
    </div>

    <div class="space-y-3">
      <div class="bg-white dark:bg-[#151515] rounded-lg border border-gray-100 dark:border-slate-800 overflow-hidden">
        <div class="flex items-center gap-3 px-4 py-3 bg-gray-50 dark:bg-[#1a1a1a] border-b border-gray-100 dark:border-slate-800">
          <span class="w-6 h-6 bg-primary text-white rounded-full flex items-center justify-center text-xs font-semibold">1</span>
          <h6 class="font-semibold text-gray-800 dark:text-gray-200">Buat Firewall Filter Rules</h6>
        </div>
        <div class="p-4 space-y-3">
          <p class="text-gray-600 dark:text-gray-400 text-xs">Blokir internet pelanggan di <code class="bg-gray-100 dark:bg-[#222] px-1.5 py-0.5 rounded text-[11px]">SUSPEND-LIST</code>, kecuali akses ke halaman isolir.</p>
          <div class="bg-slate-800 rounded-lg p-3 relative">
            <pre class="text-slate-200 text-[11px] font-mono whitespace-pre-wrap m-0">{{ commands.firewall }}</pre>
            <button type="button" class="absolute top-2 right-2 bg-white/10 text-slate-400 px-2 py-1 rounded text-[11px] hover:bg-white/20 hover:text-white cursor-pointer border-0" @click="copy(commands.firewall)"><WikuIcon name="copy" size="12" /></button>
          </div>
          <div class="flex gap-2 p-3 bg-red-50 dark:bg-red-500/10 border border-red-200 rounded-lg text-xs">
            <WikuIcon name="alert-circle" size="15" class="text-red-500 flex-shrink-0" />
            <span class="text-red-800 dark:text-red-300"><strong>Penting:</strong> Rule "Allow" harus di ATAS rule "Drop"</span>
          </div>
        </div>
      </div>

      <div class="bg-white dark:bg-[#151515] rounded-lg border border-gray-100 dark:border-slate-800 overflow-hidden">
        <div class="flex items-center gap-3 px-4 py-3 bg-gray-50 dark:bg-[#1a1a1a] border-b border-gray-100 dark:border-slate-800">
          <span class="w-6 h-6 bg-gray-400 text-white rounded-full flex items-center justify-center text-xs font-semibold">2</span>
          <h6 class="font-semibold text-gray-600 dark:text-gray-300">NAT Redirect (Opsional)</h6>
        </div>
        <div class="p-4 space-y-3">
          <p class="text-gray-600 dark:text-gray-400 text-xs">NAT rule untuk redirect HTTP traffic ke halaman isolir (opsional, membantu pelanggan melihat halaman isolir saat browsing).</p>
          <div class="bg-slate-800 rounded-lg p-3 relative">
            <pre class="text-slate-200 text-[11px] font-mono whitespace-pre-wrap m-0">{{ commands.nat }}</pre>
            <button type="button" class="absolute top-2 right-2 bg-white/10 text-slate-400 px-2 py-1 rounded text-[11px] hover:bg-white/20 hover:text-white cursor-pointer border-0" @click="copy(commands.nat)"><WikuIcon name="copy" size="12" /></button>
          </div>
          <div class="flex gap-2 p-3 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 rounded-lg text-xs">
            <WikuIcon name="info" size="15" class="text-blue-500 flex-shrink-0" />
            <span class="text-blue-800 dark:text-blue-300"><strong>203.194.112.96</strong> adalah IP server isolir — sesuaikan dengan IP server Anda</span>
          </div>
        </div>
      </div>
    </div>

    <div class="flex gap-3 p-4 bg-green-50 dark:bg-green-500/10 border border-green-200 rounded-lg">
      <WikuIcon name="check-circle" size="20" class="text-green-500 flex-shrink-0" />
      <div>
        <strong class="text-green-800 dark:text-green-300">Selesai!</strong>
        <p class="text-xs text-green-700 dark:text-green-400 mt-1">Setelah firewall rules dibuat, sistem otomatis menambah/hapus IP pelanggan ke <code class="bg-green-100 dark:bg-green-500/20 px-1.5 py-0.5 rounded text-[11px]">SUSPEND-LIST</code> saat isolir/aktivasi.</p>
      </div>
    </div>
  </div>
</template>
