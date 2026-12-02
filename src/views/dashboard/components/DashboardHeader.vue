<script setup>
import WikuIcon from "@/components/WikuIcon.vue";

defineProps({
  loading: Boolean,
});

defineEmits(["refresh", "add-widget"]);
</script>

<template>
  <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 select-none">
    <div class="flex-1">
      <h1 class="text-2xl font-black text-gray-900 dark:text-white tracking-tight">Selamat datang kembali, Admin!</h1>
      <p class="text-xs text-gray-500 dark:text-[#8e8e8e] mt-1">
        Pantau performa bisnis ISP dan aktivitas transaksi mitra secara terpusat.
        Seret widget untuk mengatur posisi.
      </p>
    </div>
    <div class="flex items-center gap-2 justify-end flex-shrink-0 flex-wrap">
      <button
        class="px-3 py-1.5 text-xs font-bold text-gray-700 dark:text-[#8e8e8e] bg-gray-100 dark:bg-[#222] rounded-lg hover:bg-gray-200 dark:hover:bg-[#2a2a2a] transition-all disabled:opacity-50 whitespace-nowrap cursor-pointer border-none"
        @click="$emit('refresh')"
        :disabled="loading"
      >
        <span class="flex items-center gap-1.5">
          <WikuIcon name="refresh-cw" size="14" :class="{ 'animate-spin': loading }" />
          <span>Muat Ulang</span>
        </span>
      </button>
      <button
        class="px-3 py-1.5 text-xs font-bold text-white bg-primary rounded-lg hover:bg-primary/90 transition-all disabled:opacity-50 whitespace-nowrap cursor-pointer border-none"
        @click="$emit('add-widget')"
        :disabled="loading"
      >
        <span class="flex items-center gap-1.5">
          <WikuIcon name="plus" size="14" />
          <span>Tambah Widget</span>
        </span>
      </button>
    </div>
  </div>
</template>
