<script setup>
import { ref, computed, onMounted } from "vue";
import { useAuthStore } from "@/store/auth";
import { useToastStore } from "@/stores/toast";
import { useConfirmStore } from "@/stores/confirm";
import ApiService from "@/service/ApiService";
import WikuIcon from "@/components/WikuIcon.vue";
import WButton from "@/components/ui/WButton.vue";
import WInput from "@/components/ui/WInput.vue";
import WDialog from "@/components/ui/WDialog.vue";
import { formatCurrency } from "@/service/Helper";

const auth = useAuthStore();
const toast = useToastStore();
const confirm = useConfirmStore();
const isIsp = computed(() => auth.isIsp);

const MIN_WITHDRAW = 25000;
const WITHDRAW_FEE = 1000;

const loading = ref(true);
const processingId = ref(null);
const items = ref([]);
const mikrotiks = ref([]);
const bank = ref({ bankName: "", accountNumber: "", accountName: "" });

const showDialog = ref(false);
const selectedMikrotik = ref(null);
const withdrawAll = ref(false);
const amount = ref("");
const submitting = ref(false);

const totalReceived = computed(() => Math.max(0, (Number(amount.value) || 0) - WITHDRAW_FEE));
const hasBank = computed(() => !!bank.value.accountNumber && bank.value.accountNumber !== "-");
const totalBalance = computed(() => mikrotiks.value.reduce((sum, m) => sum + Number(m.balance || 0), 0));

const statusStyle = {
  PENDING: "bg-amber-50 text-amber-600 dark:bg-amber-500/10",
  APPROVED: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10",
  REJECTED: "bg-red-50 text-red-600 dark:bg-red-500/10",
};
const statusLabel = { PENDING: "Menunggu", APPROVED: "Disetujui", REJECTED: "Ditolak" };

function extractError(payload) {
  if (Array.isArray(payload?.error) && payload.error.length) {
    return payload.error.map((e) => e.message).filter(Boolean).join(", ");
  }
  return payload?.message || "Terjadi kesalahan";
}

function formatDate(date) {
  if (!date) return "-";
  return new Date(date).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

async function loadMikrotiks() {
  if (isIsp.value) return;
  try {
    const res = await ApiService.query("isp/mikrotik/list");
    mikrotiks.value = res.data.success ? res.data.data : [];
  } catch {
    mikrotiks.value = [];
  }
}

async function loadBank() {
  if (isIsp.value) return;
  try {
    const res = await ApiService.query("isp/payment_settings/bank");
    if (res.data.success) bank.value = res.data.data;
  } catch {
    // diamkan
  }
}

async function load() {
  loading.value = true;
  try {
    const res = await ApiService.query("isp/withdraw_history");
    items.value = res.data.success ? res.data.data : [];
  } catch (error) {
    toast.error("Gagal", extractError(error?.response?.data));
  } finally {
    loading.value = false;
  }
}

function openDialog(item) {
  selectedMikrotik.value = item;
  amount.value = "";
  withdrawAll.value = false;
  showDialog.value = true;
}

function toggleAll() {
  amount.value = withdrawAll.value ? String(selectedMikrotik.value?.balance || 0) : "";
}

async function submit() {
  const nominal = Number(amount.value) || 0;
  const available = Number(selectedMikrotik.value?.balance || 0);
  if (nominal < MIN_WITHDRAW) {
    return toast.warn("Peringatan", `Minimal penarikan Rp ${MIN_WITHDRAW.toLocaleString("id-ID")}`);
  }
  if (nominal > available) {
    return toast.warn("Peringatan", "Nominal tidak boleh melebihi saldo server ini");
  }
  submitting.value = true;
  try {
    const res = await ApiService.post("isp/withdraw", {
      amount: nominal,
      vendorId: selectedMikrotik.value?.vendorId,
    });
    if (res.data.success) {
      toast.success("Berhasil", res.data.message);
      showDialog.value = false;
      await Promise.all([load(), loadMikrotiks()]);
    } else {
      toast.error("Gagal", extractError(res.data));
    }
  } catch (error) {
    toast.error("Gagal", extractError(error?.response?.data));
  } finally {
    submitting.value = false;
  }
}

function askUpdateStatus(item, status) {
  const isApprove = status === "APPROVED";
  const who = item.mitraName || `User #${item.userId}`;
  confirm.show({
    title: isApprove ? "Setujui Penarikan" : "Tolak Penarikan",
    message: isApprove
      ? `Setujui penarikan ${formatCurrency(item.amount)} dari ${who}? Pastikan transfer sudah dilakukan ke rekening ${item.bankName} ${item.accountNumber}.`
      : `Tolak penarikan ${formatCurrency(item.amount)} dari ${who}? Saldo mitra akan dikembalikan sebesar ${formatCurrency(item.amount)}.`,
    acceptLabel: isApprove ? "Setujui" : "Tolak",
    onAccept: () => updateStatus(item, status),
  });
}

async function updateStatus(item, status) {
  processingId.value = item.id;
  try {
    const res = await ApiService.put(`isp/withdraw/status/${item.id}`, { status });
    if (res.data.success) {
      toast.success("Berhasil", res.data.message);
      await load();
    } else {
      toast.error("Gagal", extractError(res.data));
    }
  } catch (error) {
    toast.error("Gagal", extractError(error?.response?.data));
  } finally {
    processingId.value = null;
  }
}

onMounted(async () => {
  await Promise.all([load(), loadMikrotiks(), loadBank()]);
});
</script>

<template>
  <div class="h-full flex flex-col">
    <!-- Toolbar -->
    <div class="h-11 flex items-center justify-between px-4 border-b border-gray-200 dark:border-[#262626] flex-shrink-0">
      <div class="flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-[#878787]">
        <WikuIcon name="banknote" size="14" class="text-primary" />
        <span class="font-semibold text-gray-700 dark:text-zinc-300">Penarikan Dana</span>
      </div>
      <span v-if="!isIsp" class="text-[11px] text-gray-500 dark:text-[#878787]">
        Total saldo: <span class="font-bold text-gray-800 dark:text-zinc-200">{{ formatCurrency(totalBalance) }}</span>
      </span>
    </div>

    <div class="flex-1 overflow-auto p-4 space-y-4">
      <!-- Mitra: saldo per server mikrotik -->
      <template v-if="!isIsp">
        <div v-if="!hasBank" class="rounded-xl border border-red-200 dark:border-red-500/20 bg-red-50 dark:bg-red-500/10 p-4 flex items-start gap-3">
          <WikuIcon name="alert-triangle" size="18" class="text-red-500 flex-shrink-0 mt-0.5" />
          <div class="flex-1">
            <p class="text-xs font-semibold text-red-700 dark:text-red-400">Rekening Belum Terdaftar</p>
            <p class="text-[11px] text-red-600 dark:text-red-400/80 mt-0.5">Tambahkan rekening bank di Pengaturan → Pembayaran untuk melakukan penarikan.</p>
          </div>
        </div>

        <div v-if="mikrotiks.length" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          <div
            v-for="m in mikrotiks"
            :key="m.id"
            class="rounded-lg border border-gray-100 dark:border-slate-800 bg-white dark:bg-[#151515] overflow-hidden"
          >
            <div class="h-0.5 bg-gradient-to-r from-primary to-indigo-500" />
            <div class="p-3 space-y-2">
              <div class="flex items-center gap-2 min-w-0">
                <div class="w-7 h-7 rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <WikuIcon name="router" size="13" class="text-primary" />
                </div>
                <div class="min-w-0 flex-1">
                  <p class="text-[11px] font-semibold text-gray-900 dark:text-white truncate">{{ m.name }}</p>
                  <span class="text-[9px]" :class="m.status === 'online' ? 'text-emerald-600' : 'text-red-500'">{{ m.status === 'online' ? 'Online' : 'Offline' }}</span>
                </div>
              </div>

              <div class="flex items-end justify-between gap-2">
                <div>
                  <p class="text-[9px] uppercase tracking-wider text-gray-400">Saldo</p>
                  <p class="text-base font-black text-gray-900 dark:text-white leading-tight">{{ formatCurrency(m.balance) }}</p>
                </div>
                <div class="text-right">
                  <p class="text-[9px] text-gray-400">Tertunda</p>
                  <p class="text-[11px] font-semibold text-amber-600 dark:text-amber-400">{{ formatCurrency(m.balancePending) }}</p>
                </div>
              </div>

              <button
                class="w-full inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[10px] font-bold rounded-md transition-colors cursor-pointer border-none"
                :class="(!hasBank || Number(m.balance) < MIN_WITHDRAW)
                  ? 'bg-gray-100 dark:bg-[#222] text-gray-400 cursor-not-allowed'
                  : 'bg-primary text-white hover:bg-primary-hover'"
                :disabled="!hasBank || Number(m.balance) < MIN_WITHDRAW"
                @click="openDialog(m)"
              >
                <WikuIcon name="arrow-up-right" size="12" />
                Tarik Dana
              </button>
            </div>
          </div>
        </div>
        <div v-else class="rounded-xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-[#151515] py-16 text-center">
          <WikuIcon name="router" size="26" class="text-gray-300 mb-2 block mx-auto" />
          <p class="text-xs text-gray-400">Belum ada server MikroTik terdaftar.</p>
        </div>
      </template>

      <!-- Table -->
      <div class="rounded-xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-[#151515] overflow-hidden">
        <div class="px-4 py-2.5 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between">
          <span class="text-xs font-semibold text-gray-700 dark:text-gray-300">{{ isIsp ? "Daftar Pengajuan Mitra" : "Riwayat Penarikan" }}</span>
          <span class="text-[11px] text-gray-400">Total: {{ items.length }}</span>
        </div>

        <table class="w-full border-collapse">
          <thead>
            <tr class="border-0">
              <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0 text-left w-10">#</th>
              <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0 text-left">Tanggal</th>
              <th v-if="isIsp" class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0 text-left">Mitra</th>
              <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0 text-left">Nominal</th>
              <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0 text-left">Rekening</th>
              <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0 text-left">Status</th>
              <th v-if="isIsp" class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-b border-gray-200 dark:border-[#262626] text-left w-40">Aksi</th>
            </tr>
          </thead>
          <tbody v-if="loading">
            <tr v-for="n in 5" :key="n" class="border-0">
              <td v-for="c in (isIsp ? 7 : 5)" :key="c" class="px-2 py-2 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0">
                <div class="h-3 bg-gray-200 dark:bg-[#333] rounded animate-pulse" :style="{ width: c === 1 ? '20px' : '60%' }" />
              </td>
            </tr>
          </tbody>
          <tbody v-else>
            <tr v-for="(row, idx) in items" :key="row.id" class="border-0 hover:bg-gray-100/50 dark:hover:bg-white/[0.05]">
              <td class="px-2 py-1.5 text-[11px] text-gray-400 dark:text-[#878787] border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0">{{ idx + 1 }}</td>
              <td class="px-2 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0 whitespace-nowrap">{{ formatDate(row.createdAt) }}</td>
              <td v-if="isIsp" class="px-2 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0">{{ row.mitraName || `User #${row.userId}` }}</td>
              <td class="px-2 py-1.5 text-[11px] font-semibold text-gray-900 dark:text-white border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0 whitespace-nowrap">{{ formatCurrency(row.amount) }}</td>
              <td class="px-2 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0">
                <span class="font-medium">{{ row.bankName }}</span> · {{ row.accountNumber }} · {{ row.accountName }}
              </td>
              <td class="px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0">
                <span class="text-[10px] font-bold px-2 py-0.5 rounded-full" :class="statusStyle[row.status] || 'bg-gray-100 text-gray-500'">
                  {{ statusLabel[row.status] || row.status }}
                </span>
              </td>
              <td v-if="isIsp" class="px-2 py-1.5 border-b border-gray-200 dark:border-[#262626]">
                <div v-if="row.status === 'PENDING'" class="flex items-center gap-1.5">
                  <WButton size="sm" severity="success" :loading="processingId === row.id" @click="askUpdateStatus(row, 'APPROVED')">Setujui</WButton>
                  <WButton size="sm" severity="danger" :disabled="processingId === row.id" @click="askUpdateStatus(row, 'REJECTED')">Tolak</WButton>
                </div>
                <span v-else class="text-[11px] text-gray-400">—</span>
              </td>
            </tr>
          </tbody>
        </table>

        <div v-if="!loading && items.length === 0" class="flex items-center justify-center py-16 text-[11px] text-gray-400 dark:text-[#878787]">
          <div class="text-center">
            <WikuIcon name="banknote" size="24" class="mx-auto mb-2 text-gray-300 dark:text-[#555]" />
            <p>Belum ada pengajuan penarikan</p>
          </div>
        </div>
      </div>
    </div>

    <!-- Dialog Tarik Dana (mitra, per server) -->
    <WDialog v-model:visible="showDialog" header="Penarikan Dana" width="max-w-md">
      <div class="space-y-4">
        <div class="rounded-lg bg-gray-50 dark:bg-[#222] p-3">
          <p class="text-[11px] text-gray-500 mb-2">Dana akan dikirim ke:</p>
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-lg bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#333] flex items-center justify-center flex-shrink-0">
              <WikuIcon name="landmark" size="16" class="text-primary" />
            </div>
            <div>
              <p class="text-xs font-semibold text-gray-900 dark:text-white">{{ bank.accountNumber }} — {{ bank.bankName }}</p>
              <p class="text-[11px] text-gray-500">a.n. {{ bank.accountName }}</p>
            </div>
          </div>
        </div>

        <div class="rounded-lg bg-primary/5 p-3">
          <p class="text-[10px] text-primary">Server: {{ selectedMikrotik?.name }}</p>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="rounded-lg bg-primary/5 p-3 text-center">
            <p class="text-[10px] text-primary">Saldo Tersedia</p>
            <p class="text-base font-bold text-primary">{{ formatCurrency(selectedMikrotik?.balance || 0) }}</p>
          </div>
          <div class="rounded-lg bg-amber-50 dark:bg-amber-500/10 p-3 text-center">
            <p class="text-[10px] text-amber-600">Saldo Tertunda</p>
            <p class="text-base font-bold text-amber-700 dark:text-amber-400">{{ formatCurrency(selectedMikrotik?.balancePending || 0) }}</p>
          </div>
        </div>

        <label class="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" v-model="withdrawAll" class="accent-primary" @change="toggleAll" />
          <span class="text-xs text-gray-700 dark:text-gray-300">Tarik seluruh saldo</span>
        </label>

        <div class="space-y-1.5">
          <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Jumlah Penarikan</label>
          <WInput v-model="amount" type="number" fluid placeholder="Masukkan jumlah (min. Rp 25.000)" />
          <p class="text-[11px] text-gray-400">Minimal penarikan Rp 25.000</p>
        </div>

        <div v-if="Number(amount) >= MIN_WITHDRAW" class="border-t border-dashed border-gray-200 dark:border-[#333] pt-3 space-y-1.5">
          <div class="flex justify-between text-[11px]">
            <span class="text-gray-500">Jumlah Penarikan</span>
            <span class="font-medium text-gray-900 dark:text-white">{{ formatCurrency(amount) }}</span>
          </div>
          <div class="flex justify-between text-[11px]">
            <span class="text-gray-500">Biaya Layanan</span>
            <span class="font-medium text-red-500">- {{ formatCurrency(WITHDRAW_FEE) }}</span>
          </div>
          <div class="flex justify-between text-xs font-bold pt-1.5 border-t border-gray-100 dark:border-[#333]">
            <span class="text-gray-700 dark:text-gray-300">Total Diterima</span>
            <span class="text-primary">{{ formatCurrency(totalReceived) }}</span>
          </div>
        </div>
      </div>
      <template #footer>
        <div class="flex gap-2">
          <WButton variant="text" class="flex-1" @click="showDialog = false">Batal</WButton>
          <WButton class="flex-1" :loading="submitting" @click="submit">Kirim Permintaan</WButton>
        </div>
      </template>
    </WDialog>
  </div>
</template>
