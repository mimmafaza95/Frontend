<script setup>
import { computed } from "vue";
import { useRouter } from "vue-router";
import { useDashboardStore } from "@/store/modules/dashboard";
import { formatCurrency } from "@/service/Helper";
import WikuIcon from "@/components/WikuIcon.vue";
import WButton from "@/components/ui/WButton.vue";

const emit = defineEmits(["remove"]);

defineProps({
  title: {
    type: String,
    default: "Mitra Performa Terbaik",
  },
});

const router = useRouter();
const dash = useDashboardStore();

const mockTopCompanies = [
  { id: 1, name: "Mitra Berkah Net", totalMembers: 342, totalSales: 15850000, growth: 12.4, package: "Enterprise" },
  { id: 2, name: "Jaya Network", totalMembers: 284, totalSales: 12400000, growth: 8.7, package: "Professional" },
  { id: 3, name: "Hasanah Net", totalMembers: 215, totalSales: 9800000, growth: 15.2, package: "Professional" },
  { id: 4, name: "Bintang Media", totalMembers: 198, totalSales: 8400000, growth: -2.3, package: "Starter" },
  { id: 5, name: "Tunas Baru Net", totalMembers: 152, totalSales: 6300000, growth: 4.1, package: "Starter" },
];

const companies = computed(() =>
  dash.topCompanies?.length ? dash.topCompanies : mockTopCompanies
);
</script>

<template>
  <div class="rounded-lg border border-gray-100 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] h-full flex flex-col">
    <div class="p-5 pb-0">
      <div class="flex items-center justify-between pb-3 border-b border-gray-50 dark:border-[#2a2a2a]/50">
        <div>
          <h3 class="text-sm font-bold text-gray-900 dark:text-white">{{ title }}</h3>
          <p class="text-[10px] text-gray-400 dark:text-[#8e8e8e] font-normal mt-0.5">Peringkat reseller berdasarkan omset</p>
        </div>
        <i class="pi pi-trophy text-amber-500 text-sm"></i>
      </div>
    </div>
    <div class="p-5">
      <div class="space-y-3 mt-2">
        <div
          v-for="(item, i) in companies" :key="i"
          class="flex items-center justify-between p-2.5 rounded-lg border border-gray-50/50 dark:border-[#2a2a2a]/50 hover:bg-gray-50 dark:hover:bg-[#222]/30 transition-all cursor-pointer"
          @click="router.push('/mitra')"
        >
          <div class="flex items-center gap-3 min-w-0">
            <div
              v-if="i === 0"
              class="w-6 h-6 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-xs font-black text-amber-500 shadow-sm"
            >🥇</div>
            <div
              v-else-if="i === 1"
              class="w-6 h-6 rounded-full bg-slate-300/25 border border-slate-300/30 flex items-center justify-center text-xs font-black text-slate-500 shadow-sm"
            >🥈</div>
            <div
              v-else-if="i === 2"
              class="w-6 h-6 rounded-full bg-amber-700/10 border border-amber-700/20 flex items-center justify-center text-xs font-black text-amber-700 shadow-sm"
            >🥉</div>
            <div
              v-else
              class="w-6 h-6 rounded-full bg-gray-100 dark:bg-[#222] flex items-center justify-center text-[10px] font-bold text-gray-400 dark:text-[#8e8e8e]"
            >{{ i + 1 }}</div>
            <div class="min-w-0">
              <h4 class="text-xs font-bold text-gray-800 dark:text-[#d4d4d4] truncate leading-none mb-1">{{ item.name }}</h4>
              <p class="text-[9px] text-gray-400 font-medium flex items-center gap-1">
                <span class="inline-flex items-center text-[8px] py-0 px-1 rounded font-bold uppercase tracking-wider bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400">{{ item.package }}</span>
                <span>&bull;</span>
                <span>{{ item.totalMembers }} Pelanggan</span>
              </p>
            </div>
          </div>
          <div class="text-right">
            <span class="text-xs font-bold text-gray-900 dark:text-white leading-none">{{ formatCurrency(item.totalSales) }}</span>
            <span
              :class="['inline-flex items-center text-[8px] py-0 px-1.5 rounded font-bold mt-0.5 ml-auto w-fit', item.growth < 0 ? 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400' : 'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400']"
            >{{ `${item.growth > 0 ? '+' : ''}${item.growth}%` }}</span>
          </div>
        </div>
      </div>
    </div>
    <div class="mt-auto px-5 pb-2 pt-2 border-t border-gray-100 dark:border-[#2a2a2a] flex justify-end">
      <WButton severity="danger" variant="text" size="sm" @click="emit('remove')">
        <WikuIcon name="trash-2" size="12" />
        Hapus
      </WButton>
    </div>
  </div>
</template>
