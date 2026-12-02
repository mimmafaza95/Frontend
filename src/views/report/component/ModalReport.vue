<script setup>
import { computed } from "vue";
import WDialog from "@/components/ui/WDialog.vue";
import WButton from "@/components/ui/WButton.vue";
import WDatePicker from "@/components/ui/WDatePicker.vue";
import WSelect from "@/components/ui/WSelect.vue";

const props = defineProps({
  visible: Boolean,
  header: { type: String, default: "Filter Laporan" },
  reportType: { type: String, default: "" },
  form: { type: Object, default: () => ({}) },
  servers: { type: Array, default: () => [] },
  mitras: { type: Array, default: () => [] },
});

const emit = defineEmits(["update:visible", "update:form", "submit"]);

const visible = computed({
  get: () => props.visible,
  set: (v) => emit("update:visible", v),
});

const form = computed({
  get: () => props.form,
  set: (v) => emit("update:form", v),
});

const isBalanceSheet = computed(() => props.reportType === "balance_sheet");

const filteredServers = computed(() => {
  if (form.value.mitraId == null) return props.servers;
  const m = props.mitras.find((x) => x.id === form.value.mitraId);
  if (!m) return [];
  return props.servers.filter((s) => s.vendorId != null && m.vendorIds.includes(s.vendorId));
});

const serverOptions = computed(() => [
  { label: "Semua Server", value: null },
  ...filteredServers.value.map((s) => ({
    label: s.vendorName && s.vendorName !== s.name ? `${s.name} (${s.vendorName})` : s.name,
    value: s.vendorId ?? s.id,
  })),
]);

const mitraOptions = computed(() => props.mitras.map((m) => ({ label: m.name, value: m.id })));

function update(key, val) {
  if (key === "mitraId" && form.value.vendorId != null) {
    form.value = { ...form.value, mitraId: val, vendorId: null };
    return;
  }
  form.value = { ...form.value, [key]: val };
}
</script>

<template>
  <WDialog v-model:visible="visible" :header="header" width="max-w-sm">
    <div class="space-y-3.5">
      <template v-if="!isBalanceSheet">
        <div>
          <label class="block text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wide mb-1.5">Dari Tanggal</label>
          <WDatePicker :model-value="form.startDate" @update:model-value="update('startDate', $event)" fluid placeholder="Pilih tanggal" />
        </div>
        <div>
          <label class="block text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wide mb-1.5">Sampai Tanggal</label>
          <WDatePicker :model-value="form.endDate" @update:model-value="update('endDate', $event)" fluid placeholder="Pilih tanggal" />
        </div>
      </template>
      <template v-else>
        <div>
          <label class="block text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wide mb-1.5">Per Tanggal</label>
          <WDatePicker :model-value="form.endDate" @update:model-value="update('endDate', $event)" fluid placeholder="Pilih tanggal" />
        </div>
      </template>
      <div v-if="mitras.length">
        <label class="block text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wide mb-1.5">Mitra</label>
        <WSelect :options="mitraOptions" :model-value="form.mitraId" @update:model-value="update('mitraId', $event)" placeholder="Pilih Mitra" />
      </div>
      <div>
        <label class="block text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wide mb-1.5">Server</label>
        <WSelect :options="serverOptions" :model-value="form.vendorId" @update:model-value="update('vendorId', $event)" placeholder="Semua Server" clearable />
      </div>
    </div>
    <template #footer>
      <div class="flex justify-end gap-2">
        <WButton severity="gray" variant="ghost" size="md" @click="visible = false">Batal</WButton>
        <WButton severity="primary" size="md" @click="emit('submit')">Tampilkan Laporan</WButton>
      </div>
    </template>
  </WDialog>
</template>
