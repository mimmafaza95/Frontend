<script setup>
import { ref, computed, watch, onMounted } from "vue";
import ApiService from "@/service/ApiService";
import { useToastStore } from "@/stores/toast";
import { useAuthStore } from "@/store/auth";
import { formatCurrency } from "@/service/Helper";
import WikuIcon from "@/components/WikuIcon.vue";
import WDialog from "@/components/ui/WDialog.vue";
import WSelect from "@/components/ui/WSelect.vue";
import WButton from "@/components/ui/WButton.vue";
import MonthPicker from "./components/MonthPicker.vue";

const props = defineProps({
  visible: { type: Boolean, default: false },
  mode: { type: String, default: "add" }, // 'add' | 'edit'
  invoice: { type: Object, default: null },
});
const emit = defineEmits(["update:visible", "refresh"]);

const toast = useToastStore();
const auth = useAuthStore();

const visible = computed({
  get: () => props.visible,
  set: (v) => emit("update:visible", v),
});

const canCreate = computed(() => auth.hasPermission("vendor_history_payment_create"));

const loadingSubmit = ref(false);
const loadingCustomer = ref(false);
const loadingUnpaid = ref(false);

const customerList = ref([]);
const discountList = ref([]);
const unpaidInvoices = ref([]);
const selectedPreviousInvoices = ref([]);

const formData = ref(blankForm());
const skipDiscount = ref(false);
const selectedDiscount = ref(null); // object Diskon (bisa legacy/sintetis)
const discountSelectId = ref(null); // id untuk binding WSelect
const validate = ref({ name: "", amount: "", monthYear: "" });

function blankForm() {
  return {
    id: null,
    name: null,
    amount: 0,
    createAll: false,
    cancelAll: false,
    memberId: null,
    monthYear: "",
    status: "PENDING",
    uniqueCode: 0,
    approveDate: null,
    remainingAmount: 0,
    totalAmount: 0,
  };
}

const isEdit = computed(() => props.mode === "edit");

// --- Options ---
const customerOptions = computed(() =>
  customerList.value.map((c) => ({ label: c.name, value: c.id, raw: c }))
);

const discountOptions = computed(() =>
  discountList.value.map((d) => ({
    label: `${d.name} (${d.discountType === "percentage" ? `${parseFloat(d.discountValue)}%` : `Rp ${Number(d.discountValue).toLocaleString("id-ID")}`})`,
    value: d.id,
    raw: d,
  }))
);

const statusOptions = [
  { label: "Pending", value: "PENDING" },
  { label: "Berhasil", value: "SUCCESS" },
  { label: "Piutang", value: "PARTIAL" },
  { label: "Gagal", value: "FAILED" },
  { label: "Di Batalkan", value: "CANCEL" },
];

const editStatusOptions = computed(() => {
  if (props.invoice?.status === "PENDING") return statusOptions.filter((o) => o.value !== "SUCCESS");
  return statusOptions;
});

const selectedCustomer = computed(() =>
  customerList.value.find((c) => c.id === formData.value.memberId) || null
);

const showEditStatus = computed(() => {
  if (!isEdit.value) return false;
  const inv = props.invoice;
  return !(inv?.status === "SUCCESS" && inv?.approveBy === "system");
});

// --- Fetch ---
async function getCustomers() {
  if (loadingCustomer.value) return;
  loadingCustomer.value = true;
  try {
    const res = await ApiService.query("isp/customer/list", { params: { page: 1, pageSize: 1000, sortKey: "createdAt", sortOrder: "DESC" } });
    if (res.data.success) {
      customerList.value = (res.data.data?.rows || []).map((item) => ({
        id: item.id,
        name: item.user?.name || item.name || `Pelanggan #${item.id}`,
        price: item.price,
        taxable: item.taxable,
        inclusiveTax: item.inclusiveTax,
        tax_master: item.tax_master,
        discountMasterId: item.discountMasterId,
        discount_master: item.discount_master,
      }));
    }
  } catch {} finally {
    loadingCustomer.value = false;
  }
}

async function getDiscounts() {
  try {
    const res = await ApiService.query("isp/discount/active", {});
    if (res.data.success) discountList.value = res.data.data || [];
  } catch {}
}

async function getUnpaidInvoices(memberId) {
  if (!memberId) {
    unpaidInvoices.value = [];
    selectedPreviousInvoices.value = [];
    return;
  }
  loadingUnpaid.value = true;
  try {
    const res = await ApiService.query(`isp/history_payment/list_by_member/${memberId}`, {
      params: { status: "PENDING,FAILED,CANCEL,PARTIAL", pageSize: 100 },
    });
    if (res.data.success) {
      let allItems = res.data.data?.rows || [];
      allItems = allItems.filter((inv) => inv.id !== formData.value.id);
      unpaidInvoices.value = allItems.filter((inv) => {
        if (["PENDING", "FAILED", "PARTIAL"].includes(inv.status)) return true;
        if (inv.status === "CANCEL" && isEdit.value) return String(formData.value.referencePayment || "").split(",").map((s) => s.trim()).includes(String(inv.id));
        return false;
      });
    }
  } catch {} finally {
    loadingUnpaid.value = false;
  }
}

// --- Actions ---
function setDiscount(d) {
  selectedDiscount.value = d || null;
  if (!d) { discountSelectId.value = null; return; }
  if (!discountList.value.some((x) => x.id === d.id)) discountList.value = [...discountList.value, d];
  discountSelectId.value = d.id;
}

function changeCustomer() {
  const c = selectedCustomer.value;
  if (!c) return;
  formData.value.amount = c.price;
  formData.value.memberId = c.id;
  setDiscount(c.discount_master || null);
  selectedPreviousInvoices.value = [];
  getUnpaidInvoices(c.id);
}

watch(() => formData.value.memberId, (newId) => {
  if (newId && visible.value) getUnpaidInvoices(newId);
  else { unpaidInvoices.value = []; selectedPreviousInvoices.value = []; }
});

watch(() => formData.value.cancelAll, (v) => {
  if (v) selectedPreviousInvoices.value = [];
});

function invAmount(inv) {
  if (inv.status === "PARTIAL" && parseFloat(inv.remainingAmount || 0) > 0) return parseFloat(inv.remainingAmount || 0);
  return parseFloat(inv.totalAmount || inv.amount || 0);
}

// --- Calculation ---
const calculationSummary = computed(() => {
  const member = selectedCustomer.value;
  if (!member) return null;

  let basePrice = parseFloat(formData.value.amount || 0);
  let arrearsAmount = 0;
  selectedPreviousInvoices.value.forEach((id) => {
    const inv = unpaidInvoices.value.find((i) => Number(i.id) === Number(id));
    if (inv) arrearsAmount += invAmount(inv);
  });

  if (formData.value.cancelAll && formData.value.monthYear) {
    const [y, m] = String(formData.value.monthYear).split("-").map(Number);
    const prev = new Date(y, m - 2, 1);
    const prevKey = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}`;
    const prevInv = unpaidInvoices.value.find((inv) => inv.monthYear === prevKey);
    if (prevInv && !selectedPreviousInvoices.value.some((id) => id === prevInv.id)) arrearsAmount += invAmount(prevInv);
  }

  const rawBill = basePrice < 0 ? 0 : basePrice;
  let discountAmount = 0, discountName = "", taxAmount = 0, taxName = "", totalBhp = 0, totalUso = 0;
  let totalAmount = rawBill + arrearsAmount;

  let discountSource = selectedDiscount.value;
  if (!skipDiscount.value && discountSource) {
    let val = 0;
    if (discountSource.discountType === "percentage") val = rawBill * (parseFloat(discountSource.discountValue) / 100);
    else val = parseFloat(discountSource.discountValue);
    if (val > rawBill) val = rawBill;
    discountAmount = val;
    discountName = discountSource.name;
  }

  let priceAfterDiscount = rawBill - discountAmount;
  if (priceAfterDiscount < 0) priceAfterDiscount = 0;
  totalAmount = priceAfterDiscount + arrearsAmount;

  if (member.taxable && member.tax_master) {
    const tax = member.tax_master;
    taxName = tax.description;
    const rate = parseFloat(tax.percentage) / 100;
    let calculatedTax = 0;
    if (member.inclusiveTax) {
      const dpp = priceAfterDiscount / (1 + rate);
      calculatedTax = priceAfterDiscount - dpp;
    } else {
      calculatedTax = priceAfterDiscount * rate;
      totalAmount = priceAfterDiscount + calculatedTax + arrearsAmount;
    }
    taxAmount = calculatedTax;
    if (tax.isBhpUso) {
      totalBhp = priceAfterDiscount * (parseFloat(tax.bhpPercentage || 0) / 100);
      totalUso = priceAfterDiscount * (parseFloat(tax.usoPercentage || 0) / 100);
    }
  }

  return { basePrice: rawBill, discountAmount, discountName, priceAfterDiscount, taxAmount, taxName, totalBhp, totalUso, totalAmount, isInclusive: member.inclusiveTax, arrearsAmount };
});

// --- Reset / Open ---
function resetForm() {
  formData.value = blankForm();
  skipDiscount.value = false;
  setDiscount(null);
  unpaidInvoices.value = [];
  selectedPreviousInvoices.value = [];
  validate.value = { name: "", amount: "", monthYear: "" };
}

watch(() => visible.value, (v) => {
  if (!v) { resetForm(); return; }
  validate.value = { name: "", amount: "", monthYear: "" };
  if (isEdit.value) fillEditForm();
  else formData.value.createAll = false;
  if (!customerList.value.length) getCustomers();
  if (!discountList.value.length) getDiscounts();
});

function fillEditForm() {
  const v = props.invoice;
  if (!v) return;
  formData.value.id = v.id;
  formData.value.status = v.status;
  formData.value.createAll = false;
  formData.value.cancelAll = false;
  formData.value.monthYear = v.monthYear || "";
  formData.value.memberId = v.member?.id ?? null;
  formData.value.referencePayment = v.referencePayment ?? null;
  formData.value.amount = v.amount;
  formData.value.uniqueCode = v.uniqueCode ?? 0;
  formData.value.approveDate = v.approveDate ? new Date(v.approveDate) : null;
  formData.value.remainingAmount = v.remainingAmount ?? v.totalAmount ?? 0;
  formData.value.totalAmount = v.totalAmount ?? v.amount;
  formData.value.skipDiscount = v.skipDiscount ?? false;
  skipDiscount.value = v.skipDiscount ?? false;

  // sinkron nama pelanggan dari list
  const syncName = () => {
    const c = customerList.value.find((c) => c.id === formData.value.memberId);
    if (c) formData.value.name = c;
  };
  syncName();

  if (v.discount_master) setDiscount(v.discount_master);
  else if ((v.history_payment_details || []).length) {
    const legacy = v.history_payment_details.find((d) => String(d.title || "").includes("Diskon"));
    if (legacy) setDiscount({ id: v.discountMasterId, name: legacy.title.replace("Diskon: ", ""), discountValue: Math.abs(legacy.amount), discountType: "fixed", isActive: true, isLegacy: true });
  } else if (selectedCustomer.value?.discount_master) setDiscount(selectedCustomer.value.discount_master);
  else setDiscount(null);

  if (v.referencePayment) {
    const refIds = String(v.referencePayment).split(",").map((s) => s.trim()).filter(Boolean);
    getUnpaidInvoices(formData.value.memberId).then(() => {
      selectedPreviousInvoices.value = unpaidInvoices.value.filter((inv) => refIds.includes(String(inv.id))).map((inv) => Number(inv.id));
    });
  }
}

// --- Submit ---
function validateForm() {
  validate.value = { name: "", amount: "", monthYear: "" };
  let ok = true;
  if (!formData.value.createAll && !formData.value.memberId) { validate.value.name = "Pelanggan wajib dipilih"; ok = false; }
  if (!formData.value.monthYear) { validate.value.monthYear = "Periode tagihan wajib diisi"; ok = false; }
  if (!formData.value.createAll && !(parseFloat(formData.value.amount) > 0)) { validate.value.amount = "Harga wajib diisi"; ok = false; }
  return ok;
}

function submit() {
  if (!validateForm()) return;
  loadingSubmit.value = true;
  if (isEdit.value) updateInvoice();
  else addInvoice();
}

function addInvoice() {
  ApiService.post("isp/history_payment/create", {
    name: formData.value.name?.name ?? "",
    amount: formData.value.amount ?? "",
    createAll: formData.value.createAll,
    cancelAll: formData.value.cancelAll,
    status: formData.value.status ?? "",
    monthYear: formData.value.monthYear,
    memberId: formData.value.memberId,
    discountMasterId: selectedDiscount.value?.id ?? null,
    skipDiscount: skipDiscount.value,
    previousInvoices: selectedPreviousInvoices.value,
  }).then((response) => {
    if (response.data.success) {
      toast.success("Berhasil", response.data.message, 5000);
      visible.value = false;
      emit("refresh");
    } else {
      toast.error("Gagal", response.data.message || "Gagal membuat invoice", 5000);
      if (response.data.message === "SequelizeValidationError") {
        (response.data.error || []).forEach((item) => { validate.value[item.path] = item.message; });
      }
    }
  }).catch((error) => {
    const msg = error.response?.data?.message === "SequelizeValidationError" ? "Validasi gagal" : error.response?.data?.message || error.message;
    toast.error("Gagal", msg, 5000);
    if (error.response?.data?.message === "SequelizeValidationError") {
      (error.response.data.error || []).forEach((item) => { validate.value[item.path] = item.message; });
    }
  }).finally(() => { loadingSubmit.value = false; });
}

function updateInvoice() {
  ApiService.put(`isp/history_payment/update/${formData.value.id}`, {
    amount: formData.value.amount ?? "",
    status: formData.value.status ?? "",
    monthYear: formData.value.monthYear,
    memberId: formData.value.memberId,
    uniqueCode: formData.value.uniqueCode ?? 0,
    approveDate: formData.value.approveDate ?? null,
    skipDiscount: skipDiscount.value,
    discountMasterId: selectedDiscount.value?.id ?? null,
    previousInvoices: selectedPreviousInvoices.value,
    remainingAmount: formData.value.status === "PARTIAL" ? (formData.value.remainingAmount ?? formData.value.totalAmount) : 0,
  }).then((response) => {
    if (response.data.success) {
      toast.success("Berhasil", response.data.message, 5000);
      visible.value = false;
      emit("refresh");
    } else {
      toast.error("Gagal", response.data.message || "Gagal memperbarui invoice", 5000);
      if (response.data.message === "SequelizeValidationError") {
        (response.data.error || []).forEach((item) => { validate.value[item.path] = item.message; });
      }
    }
  }).catch((error) => {
    const msg = error.response?.data?.message === "SequelizeValidationError" ? "Validasi gagal" : error.response?.data?.message || error.message;
    toast.error("Gagal", msg, 5000);
    if (error.response?.data?.message === "SequelizeValidationError") {
      (error.response.data.error || []).forEach((item) => { validate.value[item.path] = item.message; });
    }
  }).finally(() => { loadingSubmit.value = false; });
}

const arrearsSelectedTotal = computed(() =>
  selectedPreviousInvoices.value.reduce((sum, id) => {
    const inv = unpaidInvoices.value.find((i) => Number(i.id) === Number(id));
    return sum + (inv ? invAmount(inv) : 0);
  }, 0)
);

onMounted(() => { getCustomers(); getDiscounts(); });
</script>

<template>
  <WDialog
    :visible="visible"
    :header="isEdit ? 'Edit Invoice' : 'Buat Invoice'"
    width="max-w-lg"
    @update:visible="visible = $event"
  >
    <div class="space-y-3">
      <!-- createAll / cancelAll (add only) -->
      <template v-if="!isEdit">
        <label class="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" v-model="formData.createAll" class="w-3.5 h-3.5 rounded border-gray-300 text-primary focus:ring-primary/20 cursor-pointer" />
          <span class="text-[11px] font-medium text-gray-600 dark:text-zinc-400">Buat Invoice untuk semua pelanggan</span>
        </label>
        <label class="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" v-model="formData.cancelAll" class="w-3.5 h-3.5 rounded border-gray-300 text-primary focus:ring-primary/20 cursor-pointer" />
          <span class="text-[11px] font-medium text-gray-600 dark:text-zinc-400">Batalkan Invoice di bulan sebelumnya &amp; jadikan dobel tagihan</span>
        </label>
      </template>

      <!-- Unpaid invoices (merge) -->
      <div v-if="!formData.createAll && !formData.cancelAll && unpaidInvoices.length > 0" class="border border-gray-200 dark:border-[#2a2a2a] rounded-lg p-2.5 bg-gray-50 dark:bg-white/5">
        <div class="flex items-center gap-1.5 mb-2 text-[11px] font-semibold text-gray-600 dark:text-zinc-400">
          <WikuIcon name="history" size="12" /> Gabungkan Tagihan Bulan Sebelumnya
        </div>
        <div class="max-h-36 overflow-y-auto space-y-1">
          <label v-for="inv in unpaidInvoices" :key="inv.id" class="flex items-center gap-2 py-1 border-b border-dashed border-gray-200 dark:border-[#2a2a2a] last:border-0 cursor-pointer">
            <input type="checkbox" :value="Number(inv.id)" v-model="selectedPreviousInvoices" class="w-3 h-3 rounded border-gray-300 text-primary focus:ring-primary/20 cursor-pointer" />
            <span class="flex-1 flex items-center gap-1.5 text-[11px] text-gray-700 dark:text-zinc-300">
              {{ inv.monthYearView }}
              <span v-if="inv.status === 'PARTIAL'" class="px-1 py-0.5 text-[9px] font-medium text-amber-700 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-800 rounded">Partial</span>
              <span v-else-if="inv.status === 'CANCEL'" class="px-1 py-0.5 text-[9px] font-medium text-gray-500 bg-gray-100 dark:bg-white/10 border border-gray-200 dark:border-[#333] rounded">Cancel</span>
            </span>
            <span class="text-[11px] font-semibold text-gray-900 dark:text-zinc-200">{{ formatCurrency(invAmount(inv)) }}</span>
          </label>
        </div>
        <div v-if="arrearsSelectedTotal > 0" class="flex justify-between mt-2 pt-2 border-t border-gray-200/60 dark:border-[#2a2a2a] text-[11px]">
          <span class="text-red-500 font-medium">Total Tunggakan Terpilih</span>
          <span class="font-bold text-red-500">{{ formatCurrency(arrearsSelectedTotal) }}</span>
        </div>
      </div>

      <!-- Pelanggan -->
      <div v-if="!formData.createAll">
        <label class="block text-[11px] font-medium text-gray-600 dark:text-zinc-400 mb-1">Pelanggan <span class="text-red-500">*</span></label>
        <WSelect v-model="formData.memberId" :options="customerOptions" :disabled="isEdit" size="sm" :searchable="true" placeholder="Pilih Pelanggan" class="w-full" @change="changeCustomer" />
        <p v-if="validate.name" class="text-[10px] text-red-500 mt-1">{{ validate.name }}</p>
      </div>

      <!-- Periode Tagihan -->
      <div>
        <label class="block text-[11px] font-medium text-gray-600 dark:text-zinc-400 mb-1">Periode Tagihan <span class="text-red-500">*</span></label>
        <MonthPicker v-model="formData.monthYear" class="w-full" />
        <p v-if="validate.monthYear" class="text-[10px] text-red-500 mt-1">{{ validate.monthYear }}</p>
      </div>

      <!-- Harga -->
      <div v-if="!formData.createAll">
        <label class="block text-[11px] font-medium text-gray-600 dark:text-zinc-400 mb-1">Harga Pelanggan <span class="text-red-500">*</span></label>
        <input v-model.number="formData.amount" type="number" min="0" placeholder="Rp" class="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg text-gray-700 dark:text-zinc-300 outline-none focus:border-primary" />
        <p v-if="validate.amount" class="text-[10px] text-red-500 mt-1">{{ validate.amount }}</p>
      </div>

      <!-- Kode Unik (edit only) -->
      <div v-if="isEdit && !formData.createAll">
        <label class="block text-[11px] font-medium text-gray-600 dark:text-zinc-400 mb-1">Kode Unik</label>
        <input v-model.number="formData.uniqueCode" type="number" min="0" placeholder="0" class="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg text-gray-700 dark:text-zinc-300 outline-none focus:border-primary" />
      </div>

      <!-- Diskon -->
      <div v-if="!formData.createAll && formData.memberId">
        <label class="flex items-center gap-1.5 text-[11px] font-medium text-gray-600 dark:text-zinc-400 mb-1">
          <WikuIcon name="tag" size="11" class="text-green-500" /> Diskon
          <span v-if="formData.memberId && selectedCustomer?.discountMasterId" class="px-1 py-0.5 text-[9px] font-medium text-blue-600 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-800 rounded">Dari Pelanggan</span>
        </label>
        <WSelect
          v-model="discountSelectId"
          :options="discountOptions"
          size="sm"
          :clearable="true"
          :disabled="!!selectedCustomer?.discountMasterId"
          placeholder="Pilih Diskon (Opsional)"
          class="w-full"
          @change="(v) => setDiscount(v ? discountList.find((d) => d.id === v) || null : null)"
        />
        <p v-if="selectedCustomer?.discountMasterId" class="text-[10px] text-gray-500 dark:text-[#878787] mt-1">Pelanggan sudah memiliki diskon dari master data</p>
      </div>

      <!-- Skip discount -->
      <label v-if="selectedCustomer?.discountMasterId && !formData.createAll" class="flex items-center gap-2 p-2 border border-yellow-200 dark:border-yellow-800/50 bg-yellow-50 dark:bg-yellow-500/10 rounded-lg cursor-pointer">
        <input type="checkbox" v-model="skipDiscount" class="w-3.5 h-3.5 rounded border-gray-300 text-primary focus:ring-primary/20 cursor-pointer" />
        <span class="text-[11px] font-medium text-yellow-700 dark:text-yellow-300">Nonaktifkan diskon untuk invoice ini</span>
      </label>

      <!-- Ringkasan -->
      <div v-if="calculationSummary && !formData.createAll" class="border border-gray-200 dark:border-[#2a2a2a] rounded-lg p-2.5 bg-gray-50 dark:bg-white/5 space-y-1 text-[11px]">
        <div class="flex justify-between"><span class="text-gray-500 dark:text-[#878787]">Subtotal</span><span class="font-semibold text-gray-900 dark:text-zinc-200">{{ formatCurrency(calculationSummary.basePrice) }}</span></div>
        <div v-if="calculationSummary.arrearsAmount > 0" class="flex justify-between text-red-500"><span>Tunggakan Sebelumnya</span><span class="font-semibold">{{ formatCurrency(calculationSummary.arrearsAmount) }}</span></div>
        <div v-if="calculationSummary.discountAmount > 0" class="flex justify-between text-green-600"><span>Diskon ({{ calculationSummary.discountName }})</span><span class="font-semibold">- {{ formatCurrency(calculationSummary.discountAmount) }}</span></div>
        <div v-else-if="skipDiscount && selectedDiscount" class="flex justify-between text-yellow-600"><span>Diskon Dinonaktifkan</span><span class="font-semibold line-through">{{ formatCurrency(0) }}</span></div>
        <div v-if="calculationSummary.taxAmount > 0" class="flex justify-between"><span class="text-gray-500 dark:text-[#878787]">PPN ({{ calculationSummary.taxName }}) {{ calculationSummary.isInclusive ? "(inc)" : "" }}</span><span class="font-semibold text-gray-900 dark:text-zinc-200">{{ formatCurrency(calculationSummary.taxAmount) }}</span></div>
        <div class="flex justify-between pt-2 mt-1 border-t border-gray-200/60 dark:border-[#2a2a2a] font-bold text-primary"><span>Total Estimasi</span><span>{{ formatCurrency(calculationSummary.totalAmount) }}</span></div>
      </div>

      <!-- Status (edit) -->
      <div v-if="isEdit && showEditStatus">
        <label class="block text-[11px] font-medium text-gray-600 dark:text-zinc-400 mb-1">Status</label>
        <WSelect v-model="formData.status" :options="editStatusOptions" size="sm" placeholder="Status" class="w-full" />
      </div>

      <!-- Remaining (edit, PARTIAL) -->
      <div v-if="isEdit && formData.status === 'PARTIAL'">
        <label class="block text-[11px] font-medium text-gray-600 dark:text-zinc-400 mb-1">Sisa Tagihan (Remaining)</label>
        <input v-model.number="formData.remainingAmount" type="number" min="0" :max="formData.totalAmount" placeholder="Masukkan sisa tagihan" class="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg text-gray-700 dark:text-zinc-300 outline-none focus:border-primary" />
        <p class="text-[10px] text-gray-500 dark:text-[#878787] mt-1">Sisa tagihan yang belum dibayar</p>
      </div>

      <!-- approveDate (edit, SUCCESS) -->
      <div v-if="isEdit && formData.status === 'SUCCESS'">
        <label class="block text-[11px] font-medium text-gray-600 dark:text-zinc-400 mb-1">Tanggal Pembayaran</label>
        <input type="datetime-local" v-model="formData.approveDate" class="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg text-gray-700 dark:text-zinc-300 outline-none focus:border-primary" />
      </div>
    </div>

    <template #footer>
      <div class="flex items-center justify-end gap-2">
        <WButton severity="secondary" @click="visible = false">Batal</WButton>
        <WButton :loading="loadingSubmit" @click="submit">
          <WikuIcon name="save" size="12" class="mr-1" /> Simpan
        </WButton>
      </div>
    </template>
  </WDialog>
</template>
