<script setup>
import { ref, watch, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useToastStore } from "@/stores/toast";
import ApiService from "@/service/ApiService";
import DetailCustomer from "./DetailCustomer.vue";
import EditCustomer from "./EditCustomer.vue";

const route = useRoute();
const router = useRouter();
const toast = useToastStore();

const memberId = ref(null);
const memberName = ref("");
const loading = ref(true);
const editing = ref(null);
const detailKey = ref(0);

async function resolve() {
  loading.value = true;
  memberId.value = null;
  const code = route.params.customerCode;
  if (!code) {
    loading.value = false;
    return;
  }
  try {
    const res = await ApiService.query("isp/member/list", {
      params: { search: code, pageSize: 20 },
    });
    const rows = res.data?.data?.rows || [];
    const found = rows.find((r) => String(r.customerCode) === String(code));
    if (found) {
      memberId.value = found.id;
      memberName.value = found.user?.name || found.name || "";
    } else {
      toast.error("Tidak ditemukan", `Pelanggan dengan kode ${code} tidak ditemukan`);
      router.push({ name: "customer_list" });
    }
  } catch (error) {
    toast.error("Gagal", error?.response?.data?.message || "Memuat data pelanggan gagal");
    router.push({ name: "customer_list" });
  } finally {
    loading.value = false;
  }
}

onMounted(resolve);
watch(() => route.params.customerCode, resolve);

function close() {
  router.push({ name: "customer_list" });
}
</script>

<template>
  <div v-if="loading" class="p-8 text-center text-xs text-gray-400">Memuat detail pelanggan...</div>
  <DetailCustomer
    v-else-if="memberId"
    :key="detailKey"
    :member-id="memberId"
    :member-name="memberName"
    @close="close"
    @edit="(d) => (editing = d)"
  />
  <EditCustomer
    v-if="editing"
    :customer="editing"
    @close="editing = null"
    @saved="editing = null; detailKey++"
  />
</template>
