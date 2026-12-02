<script setup>
import { ref, computed, watch } from "vue";
import WikuIcon from "@/components/WikuIcon.vue";
import { useAuthStore } from "@/store/auth";
import { useToastStore } from "@/stores/toast";
import { copyText } from "@/service/Helper";
import { generateIsolirHtml } from "./isolirErrorTemplate";

const auth = useAuthStore();
const toast = useToastStore();
const dataUser = computed(() => auth.user);

const rosVersion = ref("6");
const isV7 = computed(() => rosVersion.value === "7");

const ipConfig = ref({
  localAddress: "10.200.0.1",
  poolStart: "10.200.0.2",
  poolEnd: "10.200.0.254",
});

const computedSubnet = computed(() => {
  const parts = ipConfig.value.localAddress.split(".");
  if (parts.length === 4) return `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
  return "10.200.0.0/24";
});

const logoBase64 = ref("");
async function convertLogoToBase64(url) {
  if (!url) { logoBase64.value = ""; return; }
  try {
    const baseUrl = import.meta.env.VITE_APP_BASE_URL;
    const response = await fetch(`${baseUrl}/proxy-image?url=${encodeURIComponent(url)}`);
    const result = await response.json();
    logoBase64.value = result.success && result.data ? result.data : "";
  } catch {
    logoBase64.value = "";
  }
}
watch(() => dataUser.value?.vendorLogo, (u) => convertLogoToBase64(u), { immediate: true });

const companyName = computed(() => dataUser.value?.name || "Nama Perusahaan");
const errorHtmlContent = computed(() => generateIsolirHtml(companyName.value, dataUser.value?.whatsappNo, logoBase64.value));

function copy(txt) {
  copyText(txt).then(() => toast.success("Berhasil", "Disalin ke clipboard"));
}
function downloadErrorHtml() {
  const blob = new Blob([errorHtmlContent.value], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "error.html";
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const commands = computed(() => {
  const verLabel = isV7.value ? " (ROS v7)" : " (ROS v6)";
  const { localAddress, poolStart, poolEnd } = ipConfig.value;
  return {
    step1: `/ip pool add name=POOL-SUSPEND ranges=${poolStart}-${poolEnd} comment="Pool for Isolated Clients${verLabel}"`,
    step2: `/ppp profile add name=SUSPEND local-address=${localAddress} remote-address=POOL-SUSPEND dns-server=8.8.8.8
address-list=SUSPEND-LIST comment="Profile for Isolated Clients${verLabel}"`,
    step3: `/ip proxy set enabled=yes port=1818`,
    step4a: `/ip proxy access add src-address=${computedSubnet.value} dst-port=1818 action=allow`,
    step4b: `/ip proxy access add src-address=${computedSubnet.value} action=deny redirect-to=${localAddress}:1818`,
    step4v7a: `/ip proxy access add src-address=${computedSubnet.value} dst-port=1818 action=allow`,
    step4v7b: `/ip proxy access add src-address=${computedSubnet.value} action=redirect action-data=${localAddress}:1818`,
    step5: `/ip firewall nat add chain=dstnat src-address-list=SUSPEND-LIST protocol=tcp action=redirect to-ports=1818`,
    step6a: `/ip firewall filter add chain=forward protocol=udp dst-port=53 src-address-list=SUSPEND-LIST action=accept`,
    step6c: `/ip firewall filter add chain=forward src-address-list=SUSPEND-LIST action=drop`,
  };
});

const steps = [
  { n: 1, title: "Buat IP Pool" },
  { n: 2, title: "Buat PPP Profile SUSPEND" },
  { n: 3, title: "Aktifkan Web Proxy" },
];
</script>

<template>
  <div class="space-y-4">
    <!-- ROS Version Toggle -->
    <div class="flex items-center gap-3 p-3 bg-white dark:bg-[#151515] border border-gray-100 dark:border-slate-800 rounded-lg">
      <span class="text-xs font-medium text-gray-600 dark:text-gray-300">RouterOS:</span>
      <div class="flex gap-2">
        <button type="button" :class="['px-4 py-1 rounded-md text-xs border cursor-pointer', rosVersion === '6' ? 'bg-primary text-white border-primary' : 'bg-white dark:bg-[#222] text-gray-600 dark:text-gray-300 border-gray-200 dark:border-[#333]']" @click="rosVersion = '6'">v6</button>
        <button type="button" :class="['px-4 py-1 rounded-md text-xs border cursor-pointer', rosVersion === '7' ? 'bg-primary text-white border-primary' : 'bg-white dark:bg-[#222] text-gray-600 dark:text-gray-300 border-gray-200 dark:border-[#333]']" @click="rosVersion = '7'">v7</button>
      </div>
    </div>

    <!-- IP Config -->
    <div class="bg-white dark:bg-[#151515] rounded-lg border border-gray-100 dark:border-slate-800 p-4">
      <div class="flex items-center gap-2 mb-4">
        <WikuIcon name="settings" size="16" class="text-primary" />
        <span class="font-semibold text-gray-800 dark:text-gray-200">Konfigurasi IP</span>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div class="space-y-1.5">
          <label class="text-[11px] font-medium text-gray-600 dark:text-gray-400">Local Address (Router)</label>
          <input v-model="ipConfig.localAddress" type="text" placeholder="10.200.0.1" class="w-full px-3 py-2 text-xs border border-gray-200 dark:border-[#333] rounded-lg bg-white dark:bg-[#222] outline-none focus:border-primary" />
          <span class="text-[11px] text-gray-400">IP gateway untuk client isolir</span>
        </div>
        <div class="space-y-1.5">
          <label class="text-[11px] font-medium text-gray-600 dark:text-gray-400">Pool Start</label>
          <input v-model="ipConfig.poolStart" type="text" placeholder="10.200.0.2" class="w-full px-3 py-2 text-xs border border-gray-200 dark:border-[#333] rounded-lg bg-white dark:bg-[#222] outline-none focus:border-primary" />
          <span class="text-[11px] text-gray-400">IP awal pool untuk client</span>
        </div>
        <div class="space-y-1.5">
          <label class="text-[11px] font-medium text-gray-600 dark:text-gray-400">Pool End</label>
          <input v-model="ipConfig.poolEnd" type="text" placeholder="10.200.0.254" class="w-full px-3 py-2 text-xs border border-gray-200 dark:border-[#333] rounded-lg bg-white dark:bg-[#222] outline-none focus:border-primary" />
          <span class="text-[11px] text-gray-400">IP akhir pool untuk client</span>
        </div>
      </div>
      <div class="mt-3 flex gap-2 p-3 bg-primary/5 border border-primary/20 rounded-lg text-xs">
        <WikuIcon name="lightbulb" size="15" class="text-primary flex-shrink-0 mt-0.5" />
        <span class="text-gray-700 dark:text-gray-300">Pastikan subnet IP tidak konflik dengan jaringan lain.</span>
      </div>
    </div>

    <!-- Working info -->
    <div class="flex gap-3 p-4 bg-primary/5 border border-primary/20 rounded-lg">
      <WikuIcon name="info" size="18" class="text-primary flex-shrink-0 mt-0.5" />
      <div>
        <strong class="text-gray-800 dark:text-gray-200">Cara Kerja PPPoE Isolir (Web Proxy)</strong>
        <p class="text-xs text-gray-600 dark:text-gray-400 mt-1">Saat pelanggan di-isolir, profile PPPoE diubah ke <code class="bg-white dark:bg-[#222] px-1.5 py-0.5 rounded text-primary text-[11px]">SUSPEND</code>. Pelanggan mendapat IP dari pool khusus, Web Proxy intercept HTTP request dan redirect ke halaman isolir.</p>
      </div>
    </div>

    <div v-if="isV7" class="flex gap-3 p-4 bg-amber-50 dark:bg-amber-500/10 border border-amber-300 rounded-lg">
      <WikuIcon name="alert-triangle" size="18" class="text-amber-500 flex-shrink-0 mt-0.5" />
      <div>
        <strong class="text-amber-800 dark:text-amber-300">Catatan Penting untuk RouterOS v7</strong>
        <ul class="text-xs text-amber-700 dark:text-amber-400 mt-2 space-y-1 list-disc pl-4">
          <li>Halaman isolir memakai file <strong>error.html lokal</strong> yang di-serve Web Proxy.</li>
          <li>Proxy Access Rule memakai <code class="bg-amber-100 dark:bg-amber-500/20 px-1 rounded text-[11px]">action=redirect</code> dengan <code class="bg-amber-100 dark:bg-amber-500/20 px-1 rounded text-[11px]">action-data={{ ipConfig.localAddress }}:1818</code>.</li>
          <li>Jika storage router 'flash', upload error.html ke folder <code class="bg-amber-100 dark:bg-amber-500/20 px-1 rounded text-[11px]">flash/</code>.</li>
        </ul>
      </div>
    </div>

    <!-- Steps -->
    <div class="space-y-3">
      <div v-for="s in steps" :key="s.n" class="bg-white dark:bg-[#151515] rounded-lg border border-gray-100 dark:border-slate-800 overflow-hidden">
        <div class="flex items-center gap-3 px-4 py-3 bg-gray-50 dark:bg-[#1a1a1a] border-b border-gray-100 dark:border-slate-800">
          <span class="w-6 h-6 bg-primary text-white rounded-full flex items-center justify-center text-xs font-semibold">{{ s.n }}</span>
          <h6 class="font-semibold text-gray-800 dark:text-gray-200">{{ s.title }}</h6>
        </div>
        <div class="p-4 space-y-3">
          <template v-if="s.n === 1">
            <p class="text-gray-600 dark:text-gray-400 text-xs">Buat IP pool khusus untuk klien PPPoE yang terisolir.</p>
            <div class="bg-slate-800 rounded-lg p-3 relative overflow-x-auto">
              <code class="text-slate-200 text-[11px] font-mono">{{ commands.step1 }}</code>
              <button type="button" class="absolute top-2 right-2 bg-white/10 text-slate-400 px-2 py-1 rounded text-[11px] hover:bg-white/20 hover:text-white cursor-pointer border-0" @click="copy(commands.step1)"><WikuIcon name="copy" size="12" /></button>
            </div>
            <div class="flex gap-2 p-3 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 rounded-lg text-xs">
              <WikuIcon name="alert-triangle" size="15" class="text-amber-500 flex-shrink-0" />
              <span class="text-amber-800 dark:text-amber-300">Sesuaikan rentang IP sesuai konfigurasi jaringan Anda</span>
            </div>
          </template>
          <template v-else-if="s.n === 2">
            <p class="text-gray-600 dark:text-gray-400 text-xs">Buat profile PPP untuk klien yang terisolir dengan IP dari pool khusus.</p>
            <div class="bg-slate-800 rounded-lg p-3 relative overflow-x-auto">
              <code class="text-slate-200 text-[11px] font-mono break-all">{{ commands.step2 }}</code>
              <button type="button" class="absolute top-2 right-2 bg-white/10 text-slate-400 px-2 py-1 rounded text-[11px] hover:bg-white/20 hover:text-white cursor-pointer border-0" @click="copy(commands.step2)"><WikuIcon name="copy" size="12" /></button>
            </div>
          </template>
          <template v-else>
            <p class="text-gray-600 dark:text-gray-400 text-xs">Aktifkan Web Proxy di MikroTik untuk intercept HTTP request.</p>
            <div class="bg-slate-800 rounded-lg p-3 relative overflow-x-auto">
              <code class="text-slate-200 text-[11px] font-mono break-all">{{ commands.step3 }}</code>
              <button type="button" class="absolute top-2 right-2 bg-white/10 text-slate-400 px-2 py-1 rounded text-[11px] hover:bg-white/20 hover:text-white cursor-pointer border-0" @click="copy(commands.step3)"><WikuIcon name="copy" size="12" /></button>
            </div>
            <div class="flex gap-2 p-3 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 rounded-lg text-xs">
              <WikuIcon name="info" size="15" class="text-blue-500 flex-shrink-0" />
              <span class="text-blue-800 dark:text-blue-300">Web Proxy akan listen di port <strong>1818</strong></span>
            </div>
          </template>
        </div>
      </div>

      <!-- Step 4: error.html -->
      <div class="bg-white dark:bg-[#151515] rounded-lg border border-gray-100 dark:border-slate-800 overflow-hidden">
        <div class="flex items-center gap-3 px-4 py-3 bg-gray-50 dark:bg-[#1a1a1a] border-b border-gray-100 dark:border-slate-800">
          <span class="w-6 h-6 bg-primary text-white rounded-full flex items-center justify-center text-xs font-semibold">4</span>
          <h6 class="font-semibold text-gray-800 dark:text-gray-200">Upload error.html ke MikroTik</h6>
        </div>
        <div class="p-4 space-y-3">
          <p class="text-gray-600 dark:text-gray-400 text-xs">Download/salin kode HTML di bawah, upload sebagai <strong>error.html</strong> ke MikroTik. Nama perusahaan: <strong>{{ companyName }}</strong></p>
          <div class="bg-slate-800 rounded-lg p-3 relative max-h-40 overflow-y-auto">
            <pre class="text-slate-200 text-[11px] font-mono whitespace-pre-wrap m-0">{{ errorHtmlContent }}</pre>
          </div>
          <div class="flex gap-2 flex-wrap">
            <button type="button" class="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-xs font-medium hover:bg-primary-hover cursor-pointer border-0" @click="downloadErrorHtml">
              <WikuIcon name="download" size="14" /> Download error.html
            </button>
            <button type="button" class="flex items-center gap-2 px-4 py-2 bg-white dark:bg-[#222] text-gray-600 dark:text-gray-300 rounded-lg text-xs font-medium border border-gray-200 dark:border-[#333] hover:border-primary hover:text-primary cursor-pointer" @click="copy(errorHtmlContent)">
              <WikuIcon name="copy" size="14" /> Salin Kode
            </button>
          </div>
          <div class="flex gap-2 p-3 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 rounded-lg text-xs">
            <WikuIcon name="upload" size="15" class="text-blue-500 flex-shrink-0" />
            <span class="text-blue-800 dark:text-blue-300">Upload via Winbox (Files → webproxy){{ isV7 ? ' — di ROS v7 dengan storage flash, upload ke folder flash/' : '' }}</span>
          </div>
        </div>
      </div>

      <!-- Step 5: proxy access -->
      <div class="bg-white dark:bg-[#151515] rounded-lg border border-gray-100 dark:border-slate-800 overflow-hidden">
        <div class="flex items-center gap-3 px-4 py-3 bg-gray-50 dark:bg-[#1a1a1a] border-b border-gray-100 dark:border-slate-800">
          <span class="w-6 h-6 bg-primary text-white rounded-full flex items-center justify-center text-xs font-semibold">5</span>
          <h6 class="font-semibold text-gray-800 dark:text-gray-200">Web Proxy Access Rule</h6>
        </div>
        <div class="p-4 space-y-3">
          <template v-if="!isV7">
            <p class="text-gray-600 dark:text-gray-400 text-xs">2 rule: <strong>allow</strong> agar proxy bisa serve error.html, lalu <strong>deny</strong> untuk memblokir request lain.</p>
            <div class="space-y-1">
              <span class="text-[11px] text-green-600 font-medium"><WikuIcon name="check-circle" size="12" class="inline" /> Rule 1: Allow Proxy (error.html)</span>
              <div class="bg-slate-800 rounded-lg p-3 relative overflow-x-auto">
                <pre class="text-slate-200 text-[11px] font-mono whitespace-pre-wrap m-0">{{ commands.step4a }}</pre>
                <button type="button" class="absolute top-2 right-2 bg-white/10 text-slate-400 px-2 py-1 rounded text-[11px] hover:bg-white/20 hover:text-white cursor-pointer border-0" @click="copy(commands.step4a)"><WikuIcon name="copy" size="12" /></button>
              </div>
            </div>
            <div class="space-y-1">
              <span class="text-[11px] text-red-500 font-medium"><WikuIcon name="ban" size="12" class="inline" /> Rule 2: Deny All (tampilkan error.html)</span>
              <div class="bg-slate-800 rounded-lg p-3 relative overflow-x-auto">
                <pre class="text-slate-200 text-[11px] font-mono whitespace-pre-wrap m-0">{{ commands.step4b }}</pre>
                <button type="button" class="absolute top-2 right-2 bg-white/10 text-slate-400 px-2 py-1 rounded text-[11px] hover:bg-white/20 hover:text-white cursor-pointer border-0" @click="copy(commands.step4b)"><WikuIcon name="copy" size="12" /></button>
              </div>
            </div>
          </template>
          <template v-else>
            <p class="text-gray-600 dark:text-gray-400 text-xs">2 rule: <strong>allow</strong> agar proxy bisa serve error.html, lalu <strong>redirect</strong> untuk mengarahkan request ke proxy.</p>
            <div class="space-y-1">
              <span class="text-[11px] text-green-600 font-medium"><WikuIcon name="check-circle" size="12" class="inline" /> Rule 1: Allow Proxy (error.html)</span>
              <div class="bg-slate-800 rounded-lg p-3 relative overflow-x-auto">
                <pre class="text-slate-200 text-[11px] font-mono whitespace-pre-wrap m-0">{{ commands.step4v7a }}</pre>
                <button type="button" class="absolute top-2 right-2 bg-white/10 text-slate-400 px-2 py-1 rounded text-[11px] hover:bg-white/20 hover:text-white cursor-pointer border-0" @click="copy(commands.step4v7a)"><WikuIcon name="copy" size="12" /></button>
              </div>
            </div>
            <div class="space-y-1">
              <span class="text-[11px] text-blue-500 font-medium"><WikuIcon name="navigation" size="12" class="inline" /> Rule 2: Redirect ke Proxy</span>
              <div class="bg-slate-800 rounded-lg p-3 relative overflow-x-auto">
                <pre class="text-slate-200 text-[11px] font-mono whitespace-pre-wrap m-0">{{ commands.step4v7b }}</pre>
                <button type="button" class="absolute top-2 right-2 bg-white/10 text-slate-400 px-2 py-1 rounded text-[11px] hover:bg-white/20 hover:text-white cursor-pointer border-0" @click="copy(commands.step4v7b)"><WikuIcon name="copy" size="12" /></button>
              </div>
            </div>
          </template>
          <div class="flex gap-2 p-3 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 rounded-lg text-xs">
            <WikuIcon name="alert-triangle" size="15" class="text-amber-500 flex-shrink-0 mt-0.5" />
            <span class="text-amber-800 dark:text-amber-300"><strong>Urutan Penting!</strong> Rule allow harus di atas rule deny/redirect.</span>
          </div>
        </div>
      </div>

      <!-- Step 6: firewall -->
      <div class="bg-white dark:bg-[#151515] rounded-lg border border-gray-100 dark:border-slate-800 overflow-hidden">
        <div class="flex items-center gap-3 px-4 py-3 bg-gray-50 dark:bg-[#1a1a1a] border-b border-gray-100 dark:border-slate-800">
          <span class="w-6 h-6 bg-primary text-white rounded-full flex items-center justify-center text-xs font-semibold">6</span>
          <h6 class="font-semibold text-gray-800 dark:text-gray-200">Firewall NAT & Filter</h6>
        </div>
        <div class="p-4 space-y-3">
          <p class="text-gray-600 dark:text-gray-400 text-xs">Belokkan HTTP ke Web Proxy dan pastikan DNS diizinkan.</p>
          <div class="space-y-1">
            <span class="text-[11px] text-gray-500 font-medium">NAT: Redirect HTTP ke Proxy</span>
            <div class="bg-slate-800 rounded-lg p-3 relative overflow-x-auto">
              <pre class="text-slate-200 text-[11px] font-mono whitespace-pre-wrap m-0">{{ commands.step5 }}</pre>
              <button type="button" class="absolute top-2 right-2 bg-white/10 text-slate-400 px-2 py-1 rounded text-[11px] hover:bg-white/20 hover:text-white cursor-pointer border-0" @click="copy(commands.step5)"><WikuIcon name="copy" size="12" /></button>
            </div>
          </div>
          <div class="space-y-1">
            <span class="text-[11px] text-green-600 font-medium"><WikuIcon name="check-circle" size="12" class="inline" /> Filter: Allow DNS (Port 53)</span>
            <div class="bg-slate-800 rounded-lg p-3 relative overflow-x-auto">
              <pre class="text-slate-200 text-[11px] font-mono whitespace-pre-wrap m-0">{{ commands.step6a }}</pre>
              <button type="button" class="absolute top-2 right-2 bg-white/10 text-slate-400 px-2 py-1 rounded text-[11px] hover:bg-white/20 hover:text-white cursor-pointer border-0" @click="copy(commands.step6a)"><WikuIcon name="copy" size="12" /></button>
            </div>
          </div>
          <div class="space-y-1">
            <span class="text-[11px] text-red-500 font-medium"><WikuIcon name="ban" size="12" class="inline" /> Filter: Block All Other Traffic</span>
            <div class="bg-slate-800 rounded-lg p-3 relative overflow-x-auto">
              <pre class="text-slate-200 text-[11px] font-mono whitespace-pre-wrap m-0">{{ commands.step6c }}</pre>
              <button type="button" class="absolute top-2 right-2 bg-white/10 text-slate-400 px-2 py-1 rounded text-[11px] hover:bg-white/20 hover:text-white cursor-pointer border-0" @click="copy(commands.step6c)"><WikuIcon name="copy" size="12" /></button>
            </div>
          </div>
          <div class="flex gap-2 p-3 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 rounded-lg text-xs">
            <WikuIcon name="alert-triangle" size="15" class="text-amber-500 flex-shrink-0 mt-0.5" />
            <span class="text-amber-800 dark:text-amber-300"><strong>Urutan Penting!</strong> Allow DNS → Block All Other.</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Summary -->
    <div class="flex gap-3 p-4 bg-green-50 dark:bg-green-500/10 border border-green-200 rounded-lg">
      <WikuIcon name="check-circle" size="20" class="text-green-500 flex-shrink-0" />
      <div>
        <strong class="text-green-800 dark:text-green-300">Selesai!</strong>
        <p class="text-xs text-green-700 dark:text-green-400 mt-1">Setelah setup, untuk isolir pelanggan cukup ubah profile PPPoE ke <code class="bg-green-100 dark:bg-green-500/20 px-1.5 py-0.5 rounded text-[11px]">SUSPEND</code>.</p>
      </div>
    </div>
  </div>
</template>
