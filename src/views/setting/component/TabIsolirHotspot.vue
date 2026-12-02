<script setup>
import { computed } from "vue";
import WikuIcon from "@/components/WikuIcon.vue";
import { useToastStore } from "@/stores/toast";
import { copyText } from "@/service/Helper";

const props = defineProps({ isolirUrl: { type: String, default: "" } });
const toast = useToastStore();

const errorMessage = "Anda belum melakukan pembayaran";

const loginJsCode = computed(
  () => `var error = "$(error)";
var mac = "$(mac)";

if (error == "${errorMessage}") {
    window.location.href = "${props.isolirUrl}";
}`
);

const errorsTxtLine = computed(() => `invalid-mac = ${errorMessage}`);

function copy(txt) {
  copyText(txt).then(() => toast.success("Berhasil", "Disalin ke clipboard"));
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex gap-3 p-4 bg-primary/5 border border-primary/20 rounded-lg">
      <WikuIcon name="info" size="18" class="text-primary flex-shrink-0 mt-0.5" />
      <div>
        <strong class="text-gray-800 dark:text-gray-200">Cara Kerja Hotspot Isolir</strong>
        <p class="text-xs text-gray-600 dark:text-gray-400 mt-1">Saat pelanggan di-isolir, MAC Address diubah menjadi random. Ketika login muncul error <code class="bg-white dark:bg-[#222] px-1.5 py-0.5 rounded text-primary text-[11px]">invalid-mac</code> yang otomatis redirect ke halaman isolir.</p>
      </div>
    </div>

    <div class="bg-white dark:bg-[#151515] rounded-lg border border-gray-100 dark:border-slate-800 p-4">
      <h6 class="font-semibold mb-3 text-gray-800 dark:text-gray-200">Alur Isolir Hotspot</h6>
      <div class="flex items-center gap-2 flex-wrap text-xs">
        <span class="bg-primary text-white px-3 py-1.5 rounded-md">MAC diubah random</span>
        <WikuIcon name="arrow-right" size="14" class="text-gray-400" />
        <span class="bg-amber-100 text-amber-800 px-3 py-1.5 rounded-md">Login gagal</span>
        <WikuIcon name="arrow-right" size="14" class="text-gray-400" />
        <span class="bg-red-100 text-red-800 px-3 py-1.5 rounded-md">Error: invalid-mac</span>
        <WikuIcon name="arrow-right" size="14" class="text-gray-400" />
        <span class="bg-green-100 text-green-800 px-3 py-1.5 rounded-md">Redirect ke isolir</span>
      </div>
    </div>

    <div class="space-y-3">
      <!-- Step 1 -->
      <div class="bg-white dark:bg-[#151515] rounded-lg border border-gray-100 dark:border-slate-800 overflow-hidden">
        <div class="flex items-center gap-3 px-4 py-3 bg-gray-50 dark:bg-[#1a1a1a] border-b border-gray-100 dark:border-slate-800">
          <span class="w-6 h-6 bg-primary text-white rounded-full flex items-center justify-center text-xs font-semibold">1</span>
          <h6 class="font-semibold text-gray-800 dark:text-gray-200">Edit errors.txt</h6>
        </div>
        <div class="p-4 space-y-3">
          <p class="text-gray-600 dark:text-gray-400 text-xs">Buka file <code class="bg-gray-100 dark:bg-[#222] px-1.5 py-0.5 rounded text-[11px]">errors.txt</code> di folder hotspot MikroTik dan tambahkan/ubah baris <code class="bg-gray-100 dark:bg-[#222] px-1.5 py-0.5 rounded text-[11px]">invalid-mac</code>.</p>
          <div class="bg-slate-800 rounded-lg p-3 relative">
            <code class="text-slate-200 text-[11px] font-mono">{{ errorsTxtLine }}</code>
            <button type="button" class="absolute top-2 right-2 bg-white/10 text-slate-400 px-2 py-1 rounded text-[11px] hover:bg-white/20 hover:text-white cursor-pointer border-0" @click="copy(errorsTxtLine)"><WikuIcon name="copy" size="12" /></button>
          </div>
          <div class="flex gap-2 p-3 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 rounded-lg text-xs">
            <WikuIcon name="folder" size="15" class="text-blue-500 flex-shrink-0" />
            <span class="text-blue-800 dark:text-blue-300">File ada di: <code class="bg-blue-100 dark:bg-blue-500/20 px-1 rounded">Files → hotspot → errors.txt</code></span>
          </div>
        </div>
      </div>

      <!-- Step 2 -->
      <div class="bg-white dark:bg-[#151515] rounded-lg border border-gray-100 dark:border-slate-800 overflow-hidden">
        <div class="flex items-center gap-3 px-4 py-3 bg-gray-50 dark:bg-[#1a1a1a] border-b border-gray-100 dark:border-slate-800">
          <span class="w-6 h-6 bg-primary text-white rounded-full flex items-center justify-center text-xs font-semibold">2</span>
          <h6 class="font-semibold text-gray-800 dark:text-gray-200">Edit login.html</h6>
        </div>
        <div class="p-4 space-y-3">
          <p class="text-gray-600 dark:text-gray-400 text-xs">Tambahkan kode JavaScript berikut di file <code class="bg-gray-100 dark:bg-[#222] px-1.5 py-0.5 rounded text-[11px]">login.html</code> untuk deteksi error & redirect.</p>
          <div class="bg-slate-800 rounded-lg p-3 relative">
            <pre class="text-slate-200 text-[11px] font-mono whitespace-pre-wrap m-0">{{ loginJsCode }}</pre>
            <button type="button" class="absolute top-2 right-2 bg-white/10 text-slate-400 px-2 py-1 rounded text-[11px] hover:bg-white/20 hover:text-white cursor-pointer border-0" @click="copy(loginJsCode)"><WikuIcon name="copy" size="12" /></button>
          </div>
          <div class="flex gap-2 p-3 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 rounded-lg text-xs">
            <WikuIcon name="alert-triangle" size="15" class="text-amber-500 flex-shrink-0 mt-0.5" />
            <span class="text-amber-800 dark:text-amber-300">Letakkan kode ini di dalam tag <code class="bg-amber-100 dark:bg-amber-500/20 px-1 rounded">&lt;script&gt;</code> di login.html</span>
          </div>
        </div>
      </div>

      <!-- Step 3 -->
      <div class="bg-white dark:bg-[#151515] rounded-lg border border-gray-100 dark:border-slate-800 overflow-hidden">
        <div class="flex items-center gap-3 px-4 py-3 bg-gray-50 dark:bg-[#1a1a1a] border-b border-gray-100 dark:border-slate-800">
          <span class="w-6 h-6 bg-primary text-white rounded-full flex items-center justify-center text-xs font-semibold">3</span>
          <h6 class="font-semibold text-gray-800 dark:text-gray-200">Upload File</h6>
        </div>
        <div class="p-4 space-y-3">
          <p class="text-gray-600 dark:text-gray-400 text-xs">Setelah mengedit, upload kembali ke MikroTik via Winbox.</p>
          <div class="flex gap-2 p-3 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 rounded-lg text-xs">
            <WikuIcon name="upload" size="15" class="text-blue-500 flex-shrink-0" />
            <span class="text-blue-800 dark:text-blue-300">Upload via Winbox: <code class="bg-blue-100 dark:bg-blue-500/20 px-1 rounded">Files → hotspot</code></span>
          </div>
        </div>
      </div>
    </div>

    <div class="flex gap-3 p-4 bg-green-50 dark:bg-green-500/10 border border-green-200 rounded-lg">
      <WikuIcon name="check-circle" size="20" class="text-green-500 flex-shrink-0" />
      <div>
        <strong class="text-green-800 dark:text-green-300">Selesai!</strong>
        <p class="text-xs text-green-700 dark:text-green-400 mt-1">Sistem otomatis mengubah MAC Address pelanggan menjadi random saat di-isolir. Pelanggan diarahkan ke halaman isolir ketika mencoba login.</p>
      </div>
    </div>
  </div>
</template>
