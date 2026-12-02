<script setup>
import { ref, computed, watch } from "vue";
import WikuIcon from "@/components/WikuIcon.vue";
import { useToastStore } from "@/stores/toast";
import { useCoaStore } from "@/store/modules/coa";

const props = defineProps(["openAddEdit", "openType", "detailCoa"]);
const emit = defineEmits(["update:openAddEdit", "getData", "update:detailCoa"]);

const toast = useToastStore();
const coa = useCoaStore();
const loadingSubmit = ref(false);

const openAddEdit = computed({
  get: () => props.openAddEdit,
  set: (v) => emit("update:openAddEdit", v),
});

const detailCoa = computed({
  get: () => props.detailCoa,
  set: (v) => emit("update:detailCoa", v),
});

const openType = computed(() => props.openType);

const accountTypeList = ["Aset", "Kewajiban", "Pendapatan", "Beban", "Ekuitas"];

const dataCreate = ref({
  accountNo: "",
  accountName: "",
  accountType: "",
  description: "",
});

const validate = ref({
  accountNo: "",
  accountName: "",
  accountType: "",
  description: "",
});

function resetForm() {
  Object.keys(validate.value).forEach(k => validate.value[k] = "");
  Object.keys(dataCreate.value).forEach(k => dataCreate.value[k] = "");
}

watch(openAddEdit, (v) => {
  if (v && openType.value === "edit") {
    dataCreate.value = JSON.parse(JSON.stringify(detailCoa.value));
  } else if (v) {
    resetForm();
  }
});

async function submitForm() {
  loadingSubmit.value = true;
  try {
    let res;
    if (openType.value === "add") {
      res = await coa.create(dataCreate.value);
    } else {
      res = await coa.update(dataCreate.value.id, dataCreate.value);
    }
    if (res.success) {
      openAddEdit.value = false;
      emit("getData");
      toast.success("Berhasil", res.message);
    } else {
      toast.error("Gagal", res.message);
    }
  } catch (error) {
    const errData = error.response?.data;
    if (errData?.message === "SequelizeValidationError" && errData?.error) {
      errData.error.forEach((item) => {
        validate.value[item.path] = item.message;
      });
    }
    toast.error("Gagal", errData?.message || "Validasi Gagal");
  } finally {
    loadingSubmit.value = false;
  }
}
</script>

<template>
  <Teleport to="body">
    <div v-if="openAddEdit" class="fixed inset-0 z-[9995] flex items-start justify-center pt-[10vh]">
      <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-[#181818] rounded-lg shadow-xl border border-gray-200 dark:border-[#2a2a2a] w-full max-w-md mx-3">
        <div class="flex items-center justify-between px-3.5 py-2.5 border-b border-gray-100 dark:border-[#2a2a2a]">
          <h3 class="text-sm font-semibold text-gray-900 dark:text-white">{{ openType === 'edit' ? 'Edit Rekening' : 'Tambah Rekening' }}</h3>
          <button @click="openAddEdit = false" class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer border-0 bg-transparent p-1">&times;</button>
        </div>
        <div class="px-3.5 py-3 space-y-3">
          <div class="space-y-1">
            <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">No Rekening</label>
            <input v-model="dataCreate.accountNo" placeholder="123.456.789" class="w-full px-2.5 py-1.5 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary" />
            <p v-if="validate.accountNo" class="text-[10px] text-red-500">{{ validate.accountNo }}</p>
          </div>
          <div class="space-y-1">
            <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">Nama Akun</label>
            <input v-model="dataCreate.accountName" placeholder="BCA - A/N 1234XXXXX" class="w-full px-2.5 py-1.5 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary" />
            <p v-if="validate.accountName" class="text-[10px] text-red-500">{{ validate.accountName }}</p>
          </div>
          <div class="space-y-1">
            <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">Tipe Akun</label>
            <WSelect v-model="dataCreate.accountType" :options="accountTypeList" placeholder="Pilih Tipe Akun" class="w-full" :error="!!validate.accountType" />
            <p v-if="validate.accountType" class="text-[10px] text-red-500">{{ validate.accountType }}</p>
          </div>
          <div class="space-y-1">
            <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">Keterangan</label>
            <textarea v-model="dataCreate.description" placeholder="Keterangan" rows="3" class="w-full px-2.5 py-1.5 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary resize-none" />
            <p v-if="validate.description" class="text-[10px] text-red-500">{{ validate.description }}</p>
          </div>
        </div>
        <div class="flex justify-end gap-2 px-3.5 py-2.5 border-t border-gray-100 dark:border-[#2a2a2a]">
          <button @click="openAddEdit = false" class="px-3 py-1.5 rounded-lg text-xs font-medium text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">Batal</button>
          <button @click="submitForm" :disabled="loadingSubmit" class="px-4 py-1.5 rounded-lg text-xs font-medium text-white bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer border-0">
            <template v-if="loadingSubmit">
              <span class="flex items-center gap-1"><WikuIcon name="loader-2" size="11" class="animate-spin" /> Menyimpan...</span>
            </template>
            <template v-else>Simpan</template>
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
