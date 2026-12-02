<script setup>
import { ref, watch, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useToastStore } from "@/stores/toast";
import ApiService from "@/service/ApiService";
import DetailCustomer from "../customer/DetailCustomer.vue";
import EditMitra from "./EditMitra.vue";

const route = useRoute();
const router = useRouter();
const toast = useToastStore();

const mitraId = ref(null);
const editing = ref(null);
const loading = ref(true);
const detailKey = ref(0);

async function resolve() {
  loading.value = true;
  mitraId.value = null;
  const code = route.params.customerCode;
  if (!code) {
    loading.value = false;
    return;
  }
  try {
    const res = await ApiService.get("isp/mitra/detail", code);
    if (res.data.success && res.data.data?.id) {
      mitraId.value = res.data.data.id;
    } else {
      toast.error("Tidak ditemukan", res.data.message || `Mitra ${code} tidak ditemukan`);
      router.push({ name: "mitra_list" });
    }
  } catch (error) {
    toast.error("Gagal", error?.response?.data?.message || "Memuat data mitra gagal");
    router.push({ name: "mitra_list" });
  } finally {
    loading.value = false;
  }
}

onMounted(resolve);
watch(() => route.params.customerCode, resolve);

function close() {
  router.push({ name: "mitra_list" });
}
</script>

<template>
  <div v-if="loading" class="p-8 text-center text-xs text-gray-400">Memuat detail mitra...</div>
  <template v-else-if="mitraId">
    <DetailCustomer :key="detailKey" scope="mitra" :member-id="mitraId" @close="close" @edit="(d) => (editing = d)" />
    <EditMitra v-if="editing" :mitra="editing" @close="editing = null" @saved="editing = null; detailKey++" />
  </template>
</template>
