<script setup>
import { ref, computed, onMounted } from "vue";
import WikuIcon from "@/components/WikuIcon.vue";
import { useToastStore } from "@/stores/toast";
import { useConfirmStore } from "@/stores/confirm";
import { useCoaStore } from "@/store/modules/coa";
import AddEdit from "./component/AddEdit.vue";

const toast = useToastStore();
const confirm = useConfirmStore();
const coa = useCoaStore();

const openAddEdit = ref(false);
const openType = ref("add");
const detailCoa = ref({});

const coaData = ref({
  page: 1,
  pageSize: 20,
  search: "",
  data: [],
  totalRows: 0,
  loading: false,
  sortKey: "createdAt",
  sortOrder: "DESC",
});

onMounted(() => {
  getListCoas();
});

function getListCoas() {
  const params = {
    page: coaData.value.page,
    pageSize: coaData.value.pageSize,
    search: coaData.value.search,
    sortKey: coaData.value.sortKey,
    sortOrder: coaData.value.sortOrder,
  };
  coa.fetchList(params).then((res) => {
    if (res) {
      coaData.value.data = coa.list;
      coaData.value.totalRows = coa.totalRows;
    }
  });
}

let searchTimer = null;
function searchData() {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    coaData.value.page = 1;
    getListCoas();
  }, 400);
}

function openEdit(type, value) {
  openType.value = type;
  if (value) detailCoa.value = value;
  openAddEdit.value = true;
}

function deleteData(id) {
  confirm.show({
    title: "Hapus Rekening",
    message: "Ingin menghapus data Rekening ini?",
    onAccept: async () => {
      try {
        const res = await coa.remove(id);
        if (res.success) {
          toast.success("Berhasil", res.message);
        } else {
          toast.error("Gagal", res.message);
        }
        getListCoas();
      } catch (err) {
        toast.error("Gagal", err.response?.data?.message || "Terjadi kesalahan");
      }
    },
  });
}

function goPage(p) {
  if (p >= 1 && p <= totalPages.value) {
    coaData.value.page = p;
    getListCoas();
  }
}

const totalPages = computed(() => Math.max(1, Math.ceil(coaData.value.totalRows / coaData.value.pageSize)));

const copyText = (text) => {
  navigator.clipboard.writeText(text).then(() => {
    toast.success("Berhasil", "Teks berhasil disalin");
  }).catch(() => {
    toast.error("Gagal", "Gagal menyalin teks");
  });
};
</script>

<template>
  <div class="h-full flex flex-col">
    <!-- Toolbar -->
    <div class="h-10 flex items-center justify-between px-4 border-b border-gray-200 dark:border-[#262626] flex-shrink-0">
      <div class="flex items-center gap-2">
        <div class="flex items-center gap-1.5 text-[10px] text-gray-500 dark:text-[#878787]">
          <WikuIcon name="book-open" size="13" color="#dc2626" />
          <span class="font-semibold text-gray-700 dark:text-zinc-300">Data Rekening (COA)</span>
        </div>
      </div>
      <div class="flex items-center gap-3 text-gray-500 dark:text-[#878787]">
        <div class="flex items-center gap-1.5 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded px-2 py-0.5 text-[11px] min-w-[160px]">
          <WikuIcon name="search" size="11" />
          <input v-model="coaData.search" @input="searchData" placeholder="Cari Rekening..." class="bg-transparent border-0 outline-none text-gray-700 dark:text-zinc-300 placeholder-gray-400 dark:placeholder-[#878787] w-full text-[11px]" />
        </div>
        <div class="flex overflow-hidden rounded bg-primary text-white cursor-pointer">
          <span @click="openEdit('add', null)" class="px-2.5 py-1 text-[11px] font-medium border-r border-primary-dark flex items-center gap-1 hover:bg-primary-hover transition-colors">
            <WikuIcon name="plus" size="11" />
            Tambah Rekening
          </span>
          <span @click="openEdit('add', null)" class="px-1.5 py-1 hover:bg-primary-hover transition-colors"><WikuIcon name="chevron-down" size="11" /></span>
        </div>
      </div>
    </div>

    <AddEdit
      :openAddEdit="openAddEdit"
      :openType="openType"
      :detailCoa="detailCoa"
      @update:openAddEdit="openAddEdit = $event"
      @getData="getListCoas"
    />

    <!-- Content -->
    <div class="flex-1 overflow-auto">
      <div class="p-4 flex items-center justify-between text-[11px] text-gray-500 dark:text-[#878787]">
        <span>Total Data: {{ coaData.totalRows }}</span>
      </div>

      <!-- Table -->
      <table class="w-full border-collapse">
        <thead>
          <tr class="border-0">
            <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0 text-left w-10">#</th>
            <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0 text-left">Kode Akun</th>
            <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0 text-left">Nama Akun</th>
            <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0 text-left">Tipe Akun</th>
            <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0 text-left">Deskripsi</th>
            <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-b border-gray-200 dark:border-[#262626] text-left w-14">Aksi</th>
          </tr>
        </thead>
        <tbody v-if="coa.loading">
          <tr v-for="n in 5" :key="n" class="border-0">
            <td v-for="c in 6" :key="c" class="px-2 py-2 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0">
              <div class="h-3 bg-gray-200 dark:bg-[#333] rounded animate-pulse" :style="{ width: c === 1 ? '20px' : c === 4 ? '30%' : c === 6 ? '40px' : '60%' }" />
            </td>
          </tr>
        </tbody>
        <tbody v-else>
          <tr v-for="(row, idx) in coaData.data" :key="row.id" class="border-0 hover:bg-gray-100/50 dark:hover:bg-white/[0.05] group">
            <td class="px-2 py-1.5 text-[11px] text-gray-400 dark:text-[#878787] border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0">
              {{ (coaData.page - 1) * coaData.pageSize + idx + 1 }}
            </td>
            <td class="px-2 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0">
              <span class="inline-flex items-center gap-1.5">
                {{ row.accountNo }}
                <button @click="copyText(row.accountNo)" class="text-gray-400 hover:text-primary transition-colors cursor-pointer border-0 bg-transparent p-0">
                  <WikuIcon name="copy" size="11" />
                </button>
              </span>
            </td>
            <td class="px-2 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0 max-w-[200px] truncate">{{ row.accountName ?? '-' }}</td>
            <td class="px-2 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0">{{ row.accountType ?? '-' }}</td>
            <td class="px-2 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0 max-w-[200px] truncate">{{ row.description ?? '-' }}</td>
            <td class="px-2 py-1.5 text-[11px] border-b border-gray-200 dark:border-[#262626]">
              <div v-if="row.userId" class="flex items-center gap-1">
                <button @click="openEdit('edit', row)" title="Edit" class="p-1 rounded text-gray-400 hover:text-primary hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
                  <WikuIcon name="pencil" size="12" />
                </button>
                <button @click="deleteData(row.id)" title="Hapus" class="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
                  <WikuIcon name="trash-2" size="12" />
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      <!-- Empty -->
      <div v-if="!coa.loading && coaData.data.length === 0" class="flex items-center justify-center py-16 text-[11px] text-gray-400 dark:text-[#878787]">
        <div class="text-center">
          <WikuIcon name="book-open" size="24" class="mx-auto mb-2 text-gray-300 dark:text-[#555]" />
          <p>Tidak ada data rekening</p>
        </div>
      </div>

      <!-- Pagination -->
      <div v-if="!coa.loading && coaData.data.length > 0" class="flex items-center justify-between px-4 py-2 border-t border-gray-200 dark:border-[#262626] text-[11px] text-gray-500 dark:text-[#878787]">
        <span>{{ coaData.totalRows }} rekening</span>
        <div class="flex items-center gap-1">
          <button @click="goPage(coaData.page - 1)" :disabled="coaData.page === 1" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed">&lsaquo;</button>
          <button v-for="p in totalPages" :key="p" @click="goPage(p)" :class="['px-2 py-1 rounded min-w-[24px] text-center', p === coaData.page ? 'bg-primary text-white' : 'hover:bg-gray-100 dark:hover:bg-[#222]']">{{ p }}</button>
          <button @click="goPage(coaData.page + 1)" :disabled="coaData.page === totalPages" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed">&rsaquo;</button>
        </div>
      </div>
    </div>
  </div>
</template>
