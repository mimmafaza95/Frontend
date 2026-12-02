<script setup>
import { ref, computed, onMounted } from "vue";
import { useRouter } from "vue-router";
import WikuIcon from "@/components/WikuIcon.vue";
import WButton from "@/components/ui/WButton.vue";
import WInput from "@/components/ui/WInput.vue";
import WSelect from "@/components/ui/WSelect.vue";
import WDatePicker from "@/components/ui/WDatePicker.vue";
import { useToastStore } from "@/stores/toast";
import { useConfirmStore } from "@/stores/confirm";
import { useJournalStore } from "@/store/modules/journal";
import { useCoaStore } from "@/store/modules/coa";
import { useMikrotikStore } from "@/store/modules/mikrotik";
import { formatCurrency, formatDate } from "@/service/Helper";
import AddEdit from "./component/AddEdit.vue";

const toast = useToastStore();
const confirm = useConfirmStore();
const router = useRouter();
const journalStore = useJournalStore();
const coaStore = useCoaStore();
const mikrotikStore = useMikrotikStore();

const openModal = ref(false);
const openType = ref("add");
const detail = ref(null);
const coaList = ref([]);

const data = ref({
  page: 1,
  pageSize: 20,
  search: "",
  startDate: null,
  endDate: null,
  mikrotikId: null,
  sortKey: "createdAt",
  sortOrder: "DESC",
});

const servers = computed(() => mikrotikStore.list);
const serverFilterOptions = computed(() => [
  { label: "Semua Server", value: null },
  ...mikrotikStore.list.map((s) => ({ label: s.name, value: s.vendorId ?? s.id })),
]);

onMounted(() => {
  mikrotikStore.fetchMikrotik();
  getListCoa();
  getList();
});

function getListCoa() {
  coaStore.fetchList({ page: 1, pageSize: 1000, orderBy: "accountNo", shortBy: "ASC" }).then(() => {
    coaList.value = coaStore.list;
  });
}

function getList() {
  const params = {
    page: data.value.page,
    pageSize: data.value.pageSize,
    search: data.value.search,
    sortOrder: data.value.sortOrder,
    sortKey: data.value.sortKey,
    mikrotikId: data.value.mikrotikId ?? "",
  };
  if (data.value.startDate || data.value.endDate) {
    const iso = (v) => {
      if (!v) return null;
      if (typeof v === "string") return v.slice(0, 10);
      const pad = (n) => String(n).padStart(2, "0");
      return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
    };
    const start = iso(data.value.startDate || data.value.endDate);
    const end = iso(data.value.endDate || data.value.startDate);
    params.date = [start, end];
  }
  journalStore.fetchList(params);
}

let searchTimer = null;
function searchData() {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    data.value.page = 1;
    getList();
  }, 400);
}

function resetDate() {
  data.value.startDate = null;
  data.value.endDate = null;
  data.value.page = 1;
  getList();
}

function goPage(p) {
  if (p >= 1 && p <= totalPages.value) {
    data.value.page = p;
    getList();
  }
}

const totalPages = computed(() => Math.max(1, Math.ceil(journalStore.totalRows / data.value.pageSize)));

function openAdd() {
  openType.value = "add";
  detail.value = null;
  openModal.value = true;
}

function openEdit(row) {
  openType.value = "edit";
  detail.value = row;
  openModal.value = true;
}

function deleteData(id) {
  confirm.show({
    title: "Hapus Catatan",
    message: "Ingin menghapus data Jurnal ini?",
    onAccept: async () => {
      const res = await journalStore.remove(id);
      toast[res.success ? "success" : "error"](res.success ? "Berhasil" : "Gagal", res.message);
      getList();
    },
  });
}

const usedForColor = {
  in: { icon: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20", text: "text-emerald-600 dark:text-emerald-400" },
  out: { icon: "text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/20", text: "text-red-600 dark:text-red-400" },
  transfer: { icon: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/20", text: "text-blue-600 dark:text-blue-400" },
};

const usedForIcon = {
  in: { name: "arrow-down", title: "Pemasukan" },
  out: { name: "arrow-up", title: "Pengeluaran" },
  transfer: { name: "arrow-left-right", title: "Transfer" },
};

function amountOf(row) {
  if (row.history_payment) {
    const h = row.history_payment;
    if (h.paymentType === "purchase_voucher") return h.amount - h.adminFee;
    if (h.paymentType === "payment_subscription") return h.totalAmount + h.adminFee - (h.gatewayFee || 0);
    return h.totalAmount;
  }
  return parseFloat(row.totalDebit) || 0;
}

function copyNumber(text) {
  navigator.clipboard.writeText(text).then(() => toast.success("Berhasil", "Kode disalin"));
}

function openInvoice(invoiceId) {
  if (!invoiceId) return;
  router.push({ name: "transaction_invoice", params: { invoiceId } });
}
</script>

<template>
  <div class="h-full flex flex-col">
    <div class="px-4 py-2.5 border-b border-gray-200 dark:border-[#262626] flex-shrink-0">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-1.5 text-[10px] text-gray-500 dark:text-[#878787]">
          <WikuIcon name="book-open" size="13" color="#dc2626" />
          <span class="font-semibold text-gray-700 dark:text-zinc-300">Catatan Keuangan</span>
        </div>
        <div class="flex flex-wrap items-center gap-2 text-gray-500 dark:text-[#878787]">
          <div class="w-32">
            <WDatePicker :model-value="data.startDate" @update:model-value="data.startDate = $event; data.page = 1; getList()" placeholder="Dari tanggal" size="xs" />
          </div>
          <span class="text-[10px] text-gray-400 dark:text-[#666]">-</span>
          <div class="w-32">
            <WDatePicker :model-value="data.endDate" @update:model-value="data.endDate = $event; data.page = 1; getList()" placeholder="Sampai" size="xs" />
          </div>
          <div class="w-40">
            <WSelect :options="serverFilterOptions" :model-value="data.mikrotikId" @update:model-value="data.mikrotikId = $event; data.page = 1; getList()" placeholder="Semua Server" size="xs" />
          </div>
          <div class="flex items-center gap-1.5 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded px-2 py-1 text-[11px] min-w-[140px] flex-1 sm:flex-none">
            <WikuIcon name="search" size="11" />
            <input v-model="data.search" @input="searchData" placeholder="Cari Catatan..." class="bg-transparent border-0 outline-none text-gray-700 dark:text-zinc-300 placeholder-gray-400 dark:placeholder-[#878787] w-full text-[11px]" />
          </div>
          <WButton severity="primary" size="sm" @click="openAdd">
            <WikuIcon name="plus" size="11" />
            Buat Catatan
          </WButton>
        </div>
      </div>
    </div>

    <AddEdit
      :visible="openModal"
      :open-type="openType"
      :detail="detail"
      :coa-list="coaList"
      :servers="servers"
      @update:visible="openModal = $event"
      @refresh="getList"
    />

    <div class="flex-1 overflow-auto">
      <table class="w-full border-collapse min-w-[720px]">
        <thead>
          <tr>
            <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0 text-left w-10">#</th>
            <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0 text-left">Kode</th>
            <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0 text-left">Invoice ID</th>
            <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0 text-left w-48">Keterangan</th>
            <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0 text-right">Jumlah</th>
            <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0 text-left">Tanggal</th>
            <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-b border-gray-200 dark:border-[#262626] text-left w-14">Aksi</th>
          </tr>
        </thead>
        <tbody v-if="journalStore.loading">
          <tr v-for="n in 5" :key="n">
            <td v-for="c in 7" :key="c" class="px-2 py-2 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0">
              <div class="h-3 bg-gray-200 dark:bg-[#333] rounded animate-pulse" :style="{ width: c === 1 ? '20px' : '60%' }" />
            </td>
          </tr>
        </tbody>
        <tbody v-else>
          <tr v-for="(row, idx) in journalStore.list" :key="row.id" class="hover:bg-gray-100/50 dark:hover:bg-white/[0.05]">
            <td class="px-2 py-1.5 text-[11px] text-gray-400 dark:text-[#878787] border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0">
              {{ (data.page - 1) * data.pageSize + idx + 1 }}
            </td>
            <td class="px-2 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0">
              <span class="inline-flex items-center gap-1.5 font-semibold">
                {{ row.number }}
                <button @click="copyNumber(row.number)" class="text-gray-400 hover:text-primary cursor-pointer border-0 bg-transparent p-0"><WikuIcon name="copy" size="11" /></button>
              </span>
            </td>
            <td class="px-2 py-1.5 text-[11px] border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0">
              <button
                v-if="row.invoiceId"
                @click="openInvoice(row.invoiceId)"
                class="text-emerald-600 dark:text-emerald-400 font-mono hover:underline cursor-pointer border-0 bg-transparent p-0"
                title="Lihat detail invoice"
              >{{ row.invoiceId }}</button>
              <span v-else class="text-gray-400">-</span>
            </td>
            <td class="px-2 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0">
              <div class="truncate max-w-[180px]" :title="row.description || ''">{{ row.description ?? "-" }}</div>
            </td>
            <td class="px-2 py-1.5 text-[11px] border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0 text-right font-semibold tabular-nums">
              <div class="flex items-center justify-end gap-1.5">
                <span
                  v-if="usedForIcon[row.usedFor]"
                  :title="usedForIcon[row.usedFor].title"
                  class="inline-flex items-center justify-center w-5 h-5 rounded-full border shrink-0"
                  :class="usedForColor[row.usedFor]?.icon"
                >
                  <WikuIcon :name="usedForIcon[row.usedFor].name" size="11" />
                </span>
                <span :class="usedForColor[row.usedFor]?.text || 'text-gray-700 dark:text-zinc-300'">{{ formatCurrency(amountOf(row)) }}</span>
              </div>
            </td>
            <td class="px-2 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0">
              {{ formatDate(row.transDate, "DD MMM YYYY") }}
            </td>
            <td class="px-2 py-1.5 text-[11px] border-b border-gray-200 dark:border-[#262626]">
              <div class="flex items-center gap-1">
                <button @click="openEdit(row)" title="Edit" class="p-1 rounded text-gray-400 hover:text-primary hover:bg-gray-100 dark:hover:bg-[#222] cursor-pointer border-0 bg-transparent"><WikuIcon name="pencil" size="12" /></button>
                <button @click="deleteData(row.id)" title="Hapus" class="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-gray-100 dark:hover:bg-[#222] cursor-pointer border-0 bg-transparent"><WikuIcon name="trash-2" size="12" /></button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      <div v-if="!journalStore.loading && journalStore.list.length === 0" class="flex items-center justify-center py-16 text-[11px] text-gray-400 dark:text-[#878787]">
        <div class="text-center">
          <WikuIcon name="book-open" size="24" class="mx-auto mb-2 text-gray-300 dark:text-[#555]" />
          <p>Tidak ada data catatan</p>
        </div>
      </div>

      <div v-if="!journalStore.loading && journalStore.list.length > 0" class="flex items-center justify-between px-4 py-2 border-t border-gray-200 dark:border-[#262626] text-[11px] text-gray-500 dark:text-[#878787]">
        <span>{{ journalStore.totalRows }} catatan</span>
        <div class="flex items-center gap-1">
          <button @click="goPage(data.page - 1)" :disabled="data.page === 1" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-0 bg-transparent">&lsaquo;</button>
          <button v-for="p in totalPages" :key="p" @click="goPage(p)" :class="['px-2 py-1 rounded min-w-[24px] text-center cursor-pointer border-0', p === data.page ? 'bg-primary text-white' : 'bg-transparent text-gray-500 dark:text-[#878787] hover:bg-gray-100 dark:hover:bg-[#222]']">{{ p }}</button>
          <button @click="goPage(data.page + 1)" :disabled="data.page === totalPages" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-0 bg-transparent">&rsaquo;</button>
        </div>
      </div>
    </div>
  </div>
</template>
