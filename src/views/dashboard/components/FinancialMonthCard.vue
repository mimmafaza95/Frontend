<script setup>
import { computed } from "vue";
import { useDashboardStore } from "@/store/modules/dashboard";
import { formatCurrency } from "@/service/Helper";
import WikuIcon from "@/components/WikuIcon.vue";
import WButton from "@/components/ui/WButton.vue";

const emit = defineEmits(["remove"]);

const props = defineProps({
  mode: {
    type: String,
    default: "income",
  },
  loading: {
    type: Boolean,
    default: false,
  },
});

const dash = useDashboardStore();

const config = computed(() => {
  const b = dash.balance;
  if (props.mode === "receivable") {
    return {
      label: "Piutang Bulan Ini",
      value: formatCurrency(b?.receivable || 0),
      subtext: `${b?.countReceivable || 0} transaksi belum lunas`,
      subtextIcon: "clock",
      subtextSeverity: b?.countReceivable > 0 ? "warn" : "success",
      icon: "file-text",
      iconBg: "bg-amber-500/10 text-amber-500",
    };
  }
  return {
    label: "Pendapatan Bulan Ini",
    value: formatCurrency(b?.income?.now || 0),
    subtext:
      (b?.income?.type && b?.income?.percentage != null
        ? `${b.income.type === "up" ? "↑" : "↓"} ${Math.abs(b.income.percentage).toFixed(1)}% vs bulan lalu • `
        : "") + `${b?.countIncome || 0} transaksi`,
    subtextIcon: "trending-up",
    subtextSeverity: b?.income?.type === "down" ? "danger" : "success",
    icon: "wallet",
    iconBg: "bg-emerald-500/10 text-emerald-500",
  };
});

const tagClass = (severity) => {
  const map = {
    success: "bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400",
    warn: "bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400",
    danger: "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400",
  };
  return map[severity] || map.success;
};
</script>

<template>
  <div class="rounded-lg border border-gray-100 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] h-full flex flex-col">
    <div class="p-5 flex-1">
      <div class="flex justify-between items-start">
        <div class="space-y-1.5 min-w-0">
          <p class="text-[10px] font-bold text-gray-400 dark:text-[#8e8e8e] uppercase tracking-wider truncate">
            {{ config.label }}
          </p>
          <h3 class="text-xl font-black text-gray-900 dark:text-white tracking-tight truncate">
            <div v-if="loading" class="animate-pulse bg-gray-200 dark:bg-[#333] rounded-md" style="width: 110px; height: 24px"></div>
            <span v-else>{{ config.value }}</span>
          </h3>
          <div class="flex items-center gap-1">
            <span :class="['inline-flex items-center gap-1 text-[10px] py-0.5 px-2 rounded-full font-semibold', tagClass(config.subtextSeverity)]">
              <WikuIcon :name="config.subtextIcon" size="10" />
              {{ config.subtext }}
            </span>
          </div>
        </div>
        <div :class="['w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0', config.iconBg]">
          <WikuIcon :name="config.icon" size="20" />
        </div>
      </div>
    </div>
    <div class="px-5 pb-2 pt-2 border-t border-gray-100 dark:border-[#2a2a2a] flex justify-end">
      <WButton severity="danger" variant="text" size="sm" @click="emit('remove')">
        <WikuIcon name="trash-2" size="12" />
        Hapus
      </WButton>
    </div>
  </div>
</template>
