<script setup>
import { ref, computed, watch } from "vue";
import WDialog from "@/components/ui/WDialog.vue";
import WButton from "@/components/ui/WButton.vue";
import WSelect from "@/components/ui/WSelect.vue";
import WDatePicker from "@/components/ui/WDatePicker.vue";
import WikuIcon from "@/components/WikuIcon.vue";
import { useToastStore } from "@/stores/toast";
import { useJournalStore } from "@/store/modules/journal";
import { formatCurrency } from "@/service/Helper";

const props = defineProps({
  visible: Boolean,
  openType: { type: String, default: "add" },
  detail: { type: Object, default: null },
  coaList: { type: Array, default: () => [] },
  servers: { type: Array, default: () => [] },
});

const emit = defineEmits(["update:visible", "refresh"]);

const toast = useToastStore();
const journalStore = useJournalStore();

const visible = computed({
  get: () => props.visible,
  set: (v) => emit("update:visible", v),
});

const loadingSubmit = ref(false);
const validate = ref({});
const mikrotikSelect = ref(null);
const journalId = ref(null);

const form = ref(blankForm());

function blankForm() {
  return {
    number: "",
    transDate: null,
    description: "",
    journalVersion: false,
    usedFor: "in",
    amount: "",
    journal_voucher_details: [
      { chartOfAccountId: null, amount: "", amountType: "DEBIT", description: "" },
      { chartOfAccountId: null, amount: "", amountType: "CREDIT", description: "" },
    ],
  };
}

const total = computed(() => {
  let debit = 0;
  let credit = 0;
  if (form.value.journalVersion) {
    form.value.journal_voucher_details.forEach((it) => {
      const amt = parseFloat(it.amount) || 0;
      if (it.amountType === "DEBIT") debit += amt;
      else credit += amt;
    });
  } else {
    const amt = parseFloat(form.value.amount) || 0;
    debit = amt;
    credit = amt;
  }
  return { debit, credit };
});

const isBalanced = computed(() => Math.abs(total.value.debit - total.value.credit) < 1);

const serverOptions = computed(() => props.servers.map((s) => ({ label: s.name, value: s.vendorId ?? s.id })));

function coaLabel(c) {
  return `${c.accountNo} - ${c.accountName} (${c.accountType})`;
}

const coaOptions = computed(() => props.coaList.map((c) => ({ label: coaLabel(c), value: c.id, raw: c })));

function filterCoa(types) {
  return coaOptions.value.filter((o) => types.includes(o.raw.accountType));
}

const firstCoaOptions = computed(() =>
  form.value.usedFor === "in" || form.value.usedFor === "transfer"
    ? filterCoa(["Aset"])
    : filterCoa(["Beban", "Biaya", "Kewajiban", "Aset"]),
);
const secondCoaOptions = computed(() =>
  form.value.usedFor === "in" ? filterCoa(["Pendapatan", "Ekuitas", "Kewajiban"]) : filterCoa(["Aset"]),
);

const usedForOptions = [
  { key: "in", label: "Pemasukan", icon: "download", active: "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-500 text-emerald-700 dark:text-emerald-400" },
  { key: "out", label: "Pengeluaran", icon: "upload", active: "bg-orange-50 dark:bg-orange-500/10 border-orange-500 text-orange-700 dark:text-orange-400" },
  { key: "transfer", label: "Transfer", icon: "refresh-cw", active: "bg-blue-50 dark:bg-blue-500/10 border-blue-500 text-blue-700 dark:text-blue-400" },
];

watch(visible, (v) => {
  if (v) {
    validate.value = {};
    if (props.openType === "add" || !props.detail) {
      form.value = blankForm();
      mikrotikSelect.value = null;
      journalId.value = null;
    } else {
      const d = props.detail;
      journalId.value = d.id;
      mikrotikSelect.value = d.vendor?.vendorMikrotikId ?? null;
      form.value = {
        number: d.number || "",
        transDate: d.transDate ? new Date(d.transDate) : null,
        description: d.description || "",
        journalVersion: !!d.journalVersion,
        usedFor: d.usedFor || "in",
        amount: d.totalDebit ? parseInt(d.totalDebit) : "",
        journal_voucher_details: (d.journal_voucher_details || []).map((it) => ({
          id: it.id,
          chartOfAccountId: it.chartOfAccountId,
          amount: parseFloat(it.amountType === "CREDIT" ? it.credit : it.debit),
          amountType: it.amountType,
          description: it.description || "",
        })),
      };
      if (form.value.journal_voucher_details.length < 2) {
        while (form.value.journal_voucher_details.length < 2) {
          form.value.journal_voucher_details.push({ chartOfAccountId: null, amount: "", amountType: "CREDIT", description: "" });
        }
      }
    }
  }
});

// mode sederhana: sinkronkan amount ke kedua baris agar debit=kredit
watch(
  () => form.value.amount,
  (v) => {
    if (!form.value.journalVersion && form.value.journal_voucher_details.length >= 2) {
      form.value.journal_voucher_details[0].amount = parseFloat(v) || "";
      form.value.journal_voucher_details[1].amount = parseFloat(v) || "";
    }
  },
);

function addRow() {
  const last = form.value.journal_voucher_details[form.value.journal_voucher_details.length - 1];
  const type = last && last.amountType === "DEBIT" ? "CREDIT" : "DEBIT";
  form.value.journal_voucher_details.push({ chartOfAccountId: null, amount: "", amountType: type, description: "" });
}

function removeRow(i) {
  form.value.journal_voucher_details.splice(i, 1);
}

function toIso(d) {
  if (!d) return null;
  const dt = d instanceof Date ? d : new Date(d);
  const pad = (n) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

async function submit() {
  validate.value = {};
  if (form.value.journalVersion && !isBalanced.value) {
    toast.error("Tidak Seimbang", "Total Debit dan Kredit harus sama");
    return;
  }
  loadingSubmit.value = true;
  const payload = {
    ...form.value,
    transDate: toIso(form.value.transDate),
    debit: total.value.debit,
    credit: total.value.credit,
    mikrotikId: mikrotikSelect.value,
  };
  if (!payload.journalVersion) {
    payload.journal_voucher_details = form.value.journal_voucher_details.map((it, i) => ({
      ...it,
      amountType: i === 0 ? "DEBIT" : "CREDIT",
      amount: parseFloat(form.value.amount) || 0,
    }));
  }
  try {
    const res =
      props.openType === "add"
        ? await journalStore.create(payload)
        : await journalStore.update(journalId.value, payload);
    if (res.success) {
      toast.success("Berhasil", res.message);
      visible.value = false;
      emit("refresh");
    } else {
      toast.error("Gagal", res.message === "SequelizeValidationError" ? "Validasi gagal" : res.message);
      if (res.message === "SequelizeValidationError" && Array.isArray(res.error)) {
        res.error.forEach((e) => (validate.value[e.path] = e.message));
      }
    }
  } catch (err) {
    const data = err.response?.data;
    toast.error("Gagal", data?.message === "SequelizeValidationError" ? "Validasi gagal" : data?.message || "Terjadi kesalahan");
    if (data?.message === "SequelizeValidationError" && Array.isArray(data.error)) {
      data.error.forEach((e) => (validate.value[e.path] = e.message));
    }
  } finally {
    loadingSubmit.value = false;
  }
}
</script>

<template>
  <WDialog v-model:visible="visible" :header="openType === 'add' ? 'Buat Catatan Baru' : 'Edit Catatan'" width="max-w-2xl">
    <div class="space-y-4">
      <div>
        <label class="block text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wide mb-1.5">Pilih Server</label>
        <WSelect :options="serverOptions" :model-value="mikrotikSelect" @update:model-value="mikrotikSelect = $event" :disabled="openType === 'edit'" placeholder="Pilih Server" />
        <p v-if="validate.mikrotikId" class="text-[11px] text-red-500 mt-1">{{ validate.mikrotikId }}</p>
      </div>

      <div>
        <label class="block text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wide mb-1.5"># Kode (Opsional)</label>
        <input v-model="form.number" :disabled="openType === 'edit'" placeholder="JV-1234" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-300 placeholder-gray-400 dark:placeholder-[#878787] px-3 py-2 text-xs outline-none focus:border-primary transition-colors disabled:opacity-50" />
        <p v-if="validate.number" class="text-[11px] text-red-500 mt-1">{{ validate.number }}</p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wide mb-1.5">Tanggal</label>
          <WDatePicker :model-value="form.transDate" @update:model-value="form.transDate = $event" fluid placeholder="Pilih tanggal" />
          <p v-if="validate.transDate" class="text-[11px] text-red-500 mt-1">{{ validate.transDate }}</p>
        </div>
        <div class="flex items-end">
          <label class="flex items-center gap-2 pb-2 cursor-pointer">
            <input type="checkbox" v-model="form.journalVersion" class="w-4 h-4 accent-primary" />
            <span class="text-xs font-semibold text-gray-700 dark:text-gray-300">Versi Jurnal (Manual)</span>
          </label>
        </div>
      </div>

      <div>
        <label class="block text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wide mb-1.5">Keterangan (Opsional)</label>
        <textarea v-model="form.description" rows="2" placeholder="Tulis deskripsi transaksi..." class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-300 placeholder-gray-400 dark:placeholder-[#878787] text-xs outline-none focus:border-primary px-3 py-2 resize-none"></textarea>
      </div>

      <div class="pt-3 border-t border-dashed border-gray-200 dark:border-[#2a2a2a]">
        <p v-if="validate.amount" class="text-[11px] text-red-500 mb-1">{{ validate.amount }}</p>
        <p v-if="validate.chartOfAccountId" class="text-[11px] text-red-500 mb-2">{{ validate.chartOfAccountId }}</p>

        <div class="p-3 rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#1c1c1c] mb-4">
          <label class="block text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wide mb-2.5">Pencatatan Sebagai</label>
          <div class="grid grid-cols-3 gap-2.5">
            <div
              v-for="u in usedForOptions"
              :key="u.key"
              @click="form.usedFor = u.key"
              class="flex flex-col items-center gap-1.5 p-2.5 rounded-lg border cursor-pointer transition-all"
              :class="form.usedFor === u.key ? u.active : 'bg-gray-50 dark:bg-white/[0.03] border-gray-200 dark:border-[#2a2a2a] text-gray-500'"
            >
              <WikuIcon :name="u.icon" size="16" />
              <span class="text-[11px] font-semibold">{{ u.label }}</span>
            </div>
          </div>
        </div>

        <!-- Mode sederhana -->
        <template v-if="!form.journalVersion">
          <div class="space-y-4">
            <div>
              <label class="block text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wide mb-1.5">
                Jumlah {{ form.usedFor === "in" ? "Pemasukan" : form.usedFor === "transfer" ? "Transfer" : "Pengeluaran" }}
              </label>
              <input v-model="form.amount" type="number" placeholder="0" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-300 placeholder-gray-400 dark:placeholder-[#878787] px-3 py-2 text-xs outline-none focus:border-primary transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wide mb-1.5">
                  {{ form.usedFor === "in" || form.usedFor === "transfer" ? "Penerima (Masuk Ke)" : "Kategori (Pengeluaran Untuk)" }}
                </label>
                <WSelect :options="firstCoaOptions" :model-value="form.journal_voucher_details[0]?.chartOfAccountId" @update:model-value="form.journal_voucher_details[0].chartOfAccountId = $event" placeholder="Pilih Akun" />
              </div>
              <div>
                <label class="block text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wide mb-1.5">
                  {{ form.usedFor === "in" ? "Sumber (Pemasukan Dari)" : form.usedFor === "transfer" ? "Sumber (Keluar Dari)" : "Dibayar Menggunakan" }}
                </label>
                <WSelect :options="secondCoaOptions" :model-value="form.journal_voucher_details[1]?.chartOfAccountId" @update:model-value="form.journal_voucher_details[1].chartOfAccountId = $event" placeholder="Pilih Akun" />
              </div>
            </div>
          </div>
        </template>

        <!-- Mode multi-baris (double entry) -->
        <template v-else>
          <div class="space-y-3">
            <div v-for="(row, i) in form.journal_voucher_details" :key="i" class="p-3 rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#1c1c1c] relative">
              <div v-if="form.journal_voucher_details.length > 1" class="flex justify-end">
                <button @click="removeRow(i)" class="text-red-400 hover:text-red-600 cursor-pointer border-0 bg-transparent p-0">
                  <WikuIcon name="x" size="13" />
                </button>
              </div>
              <div class="flex items-center gap-4 mb-3">
                <label class="flex items-center gap-1.5 cursor-pointer">
                  <input type="radio" :value="'DEBIT'" v-model="row.amountType" class="accent-emerald-600" />
                  <span class="text-xs font-semibold text-gray-700 dark:text-gray-300">Debit</span>
                </label>
                <label class="flex items-center gap-1.5 cursor-pointer">
                  <input type="radio" :value="'CREDIT'" v-model="row.amountType" class="accent-rose-600" />
                  <span class="text-xs font-semibold text-gray-700 dark:text-gray-300">Kredit</span>
                </label>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wide mb-1.5">Nominal</label>
                  <input v-model="row.amount" type="number" placeholder="0" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-300 placeholder-gray-400 dark:placeholder-[#878787] px-3 py-2 text-xs outline-none focus:border-primary transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
                </div>
                <div>
                  <label class="block text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wide mb-1.5">Pilih Akun</label>
                  <WSelect :options="coaOptions" :model-value="row.chartOfAccountId" @update:model-value="row.chartOfAccountId = $event" placeholder="Pilih Akun" />
                </div>
              </div>
              <div class="mt-3">
                <input v-model="row.description" placeholder="Deskripsi item (Opsional)" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-300 placeholder-gray-400 dark:placeholder-[#878787] px-3 py-2 text-xs outline-none focus:border-primary transition-colors" />
              </div>
            </div>
            <button @click="addRow" class="w-full py-2.5 rounded-lg border border-dashed border-gray-300 dark:border-[#333] bg-gray-50/50 dark:bg-white/[0.02] hover:bg-gray-100 dark:hover:bg-white/[0.05] text-xs font-semibold text-gray-600 dark:text-gray-400 cursor-pointer transition-colors flex items-center justify-center gap-1.5">
              <WikuIcon name="plus" size="13" />
              Tambah Baris Akun
            </button>
          </div>
        </template>
      </div>
    </div>

    <template #footer>
      <div class="space-y-3">
        <div class="grid grid-cols-2 gap-4 p-3 rounded-xl border transition-all" :class="form.journalVersion && !isBalanced ? 'bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/20' : 'bg-gray-50 dark:bg-white/[0.03] border-gray-100 dark:border-[#2a2a2a]'">
          <div>
            <span class="block text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase">Total Debit</span>
            <span class="text-sm font-extrabold text-emerald-600 dark:text-emerald-400">{{ formatCurrency(total.debit) }}</span>
          </div>
          <div class="text-right">
            <span class="block text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase">Total Kredit</span>
            <span class="text-sm font-extrabold text-rose-600 dark:text-rose-400">{{ formatCurrency(total.credit) }}</span>
          </div>
          <div v-if="form.journalVersion && !isBalanced" class="col-span-2 pt-2 border-t border-red-100 dark:border-red-500/20 flex items-center gap-2 text-red-600 dark:text-red-400">
            <WikuIcon name="alert-circle" size="12" />
            <span class="text-[10px] font-bold uppercase">Jurnal belum seimbang (Selisih: {{ formatCurrency(Math.abs(total.debit - total.credit)) }})</span>
          </div>
        </div>
        <div class="flex justify-end gap-2">
          <WButton severity="gray" variant="ghost" size="md" @click="visible = false">Batal</WButton>
          <WButton severity="primary" size="md" :loading="loadingSubmit" :disabled="form.journalVersion && !isBalanced" @click="submit">
            Simpan Catatan
          </WButton>
        </div>
      </div>
    </template>
  </WDialog>
</template>
