<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { useRouter } from "vue-router";
import ApiService from "@/service/ApiService";
import socket from "@/service/Socket.js";
import { useAuthStore } from "@/store/auth";
import { useToastStore } from "@/stores/toast";
import { useConfirmStore } from "@/stores/confirm";
import { formatDate, normalizeNotifRoute } from "@/service/Helper";
import WikuIcon from "@/components/WikuIcon.vue";

const router = useRouter();
const auth = useAuthStore();
const toast = useToastStore();
const confirm = useConfirmStore();

const loading = ref(true);
const notifications = ref([]);
const totalRows = ref(0);
const page = ref(1);
const pageSize = 10;
const filter = ref("all");
let socketIds = [];
let refetchTimer = null;

const totalPages = computed(() => Math.max(1, Math.ceil(totalRows.value / pageSize)));

const unreadCount = computed(() => notifications.value.filter((n) => !n.readAt).length);

const filtered = computed(() => {
  if (filter.value === "unread") return notifications.value.filter((n) => !n.readAt);
  return notifications.value;
});

function stripHtml(html) {
  return (html || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

function dateKey(d) {
  return new Date(d).toDateString();
}

function dateLabel(d) {
  const dt = new Date(d);
  const t = new Date();
  const today = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  const day = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
  const diff = Math.round((today - day) / 86400000);
  if (diff === 0) return "Hari ini";
  if (diff === 1) return "Kemarin";
  return formatDate(d, "dddd, DD MMMM YYYY");
}

const collapsed = ref({});
function toggleGroup(key) {
  collapsed.value[key] = !collapsed.value[key];
}

const grouped = computed(() => {
  const out = [];
  let cur = null;
  filtered.value.forEach((n) => {
    const k = n.createdAt ? dateKey(n.createdAt) : "unknown";
    if (!cur || cur.key !== k) {
      cur = { key: k, label: n.createdAt ? dateLabel(n.createdAt) : "", items: [] };
      out.push(cur);
    }
    cur.items.push(n);
  });
  return out;
});

const iconMap = {
  withdraw: "wallet",
  payment_subscription: "credit-card",
  purchase_voucher: "ticket",
  task_management: "list-check",
  generate_voucher_reseller: "users",
};

const colorMap = {
  withdraw: "text-amber-600 bg-amber-50 dark:bg-amber-500/10 dark:text-amber-400",
  payment_subscription: "text-blue-600 bg-blue-50 dark:bg-blue-500/10 dark:text-blue-400",
  purchase_voucher: "text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-400",
  task_management: "text-indigo-600 bg-indigo-50 dark:bg-indigo-500/10 dark:text-indigo-400",
  generate_voucher_reseller: "text-cyan-600 bg-cyan-50 dark:bg-cyan-500/10 dark:text-cyan-400",
};

function notifIcon(slug) {
  return iconMap[slug] || "bell";
}

function notifColor(slug) {
  return colorMap[slug] || "text-primary bg-primary/10";
}

function timeLabel(d) {
  if (!d) return "";
  return formatDate(d, "HH:mm");
}

async function fetchNotifications() {
  loading.value = true;
  try {
    const res = await ApiService.query("notification", { params: { page: page.value, pageSize } });
    if (res.data?.success && res.data.data) {
      notifications.value = res.data.data.rows || [];
      totalRows.value = res.data.data.count || 0;
    }
  } catch (e) {
    toast.error("Gagal", e.response?.data?.message || "Gagal memuat notifikasi", 4000);
  } finally {
    loading.value = false;
  }
}

function goPage(p) {
  if (p < 1 || p > totalPages.value || p === page.value) return;
  page.value = p;
  fetchNotifications();
}

async function markAllRead() {
  try {
    const res = await ApiService.post("notification/read_all");
    if (res.data?.success) {
      toast.success("Berhasil", res.data.message || "Semua notifikasi ditandai sudah dibaca", 3000);
      await fetchNotifications();
      auth.fetchNotifications({ page: 1, pageSize: 5 });
    } else {
      toast.error("Gagal", res.data?.message || "Gagal menandai notifikasi", 4000);
    }
  } catch (e) {
    toast.error("Gagal", e.response?.data?.message || "Gagal menandai notifikasi", 4000);
  }
}

async function viewDetail(notif) {
  if (!notif.readAt) {
    try {
      await ApiService.put(`notification/read/${notif.id}`, {});
      notif.readAt = new Date();
      auth.fetchNotifications({ page: 1, pageSize: 5 });
    } catch {}
  }
  const path = normalizeNotifRoute(notif.route);
  if (path) {
    router.push(path);
  } else {
    toast.info(notif.title, stripHtml(notif.description), 5000);
  }
}

function deleteNotification(notif) {
  confirm.show({
    title: "Hapus Notifikasi",
    message: `Hapus notifikasi "${notif.title}"?`,
    acceptLabel: "Hapus",
    onAccept: async () => {
      try {
        const res = await ApiService.delete(`notification/delete/${notif.id}`);
        if (res.data?.success) {
          toast.success("Berhasil", res.data.message || "Notifikasi dihapus", 3000);
          if (notifications.value.length === 1 && page.value > 1) page.value -= 1;
          await fetchNotifications();
          auth.fetchNotifications({ page: 1, pageSize: 5 });
        } else {
          toast.error("Gagal", res.data?.message || "Gagal menghapus notifikasi", 4000);
        }
      } catch (e) {
        toast.error("Gagal", e.response?.data?.message || "Gagal menghapus notifikasi", 4000);
      }
    },
  });
}

function scheduleRefetch() {
  if (refetchTimer) clearTimeout(refetchTimer);
  refetchTimer = setTimeout(() => fetchNotifications(), 800);
}

onMounted(() => {
  fetchNotifications();
  const ids = [auth.user?.user?.id, auth.user?.userId, Number(localStorage.getItem("userId"))]
    .map((id) => Number(id))
    .filter((id) => id > 0);
  socketIds = [...new Set(ids)];
  socketIds.forEach((id) => socket.on(`notification_${id}`, scheduleRefetch));
});

onUnmounted(() => {
  socketIds.forEach((id) => socket.off(`notification_${id}`, scheduleRefetch));
  if (refetchTimer) clearTimeout(refetchTimer);
});
</script>

<template>
  <div>
    <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
      <div class="flex items-center gap-2">
        <div class="flex items-center gap-1 border border-gray-200 dark:border-[#2a2a2a] rounded-md p-0.5">
          <button
            v-for="tab of [{ value: 'all', label: 'Semua' }, { value: 'unread', label: 'Belum dibaca' }]"
            :key="tab.value"
            class="px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer border-0"
            :class="filter === tab.value ? 'bg-primary text-white' : 'text-gray-500 dark:text-[#8e8e8e] hover:bg-gray-100 dark:hover:bg-[#222] bg-transparent'"
            @click="filter = tab.value"
          >
            {{ tab.label }}
            <span v-if="tab.value === 'unread' && unreadCount > 0" class="ml-0.5 font-bold" :class="filter === tab.value ? 'text-white/90' : 'text-primary'">{{ unreadCount }}</span>
          </button>
        </div>
      </div>
      <button
        v-if="notifications.length && unreadCount > 0"
        class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium text-gray-500 dark:text-[#a3a3a3] hover:text-primary hover:bg-primary/5 transition-colors cursor-pointer bg-transparent border-0"
        @click="markAllRead"
      >
        <WikuIcon name="check-check" size="13" />
        <span>Tandai semua dibaca</span>
      </button>
    </div>

    <div v-if="loading" class="divide-y divide-gray-100 dark:divide-[#2a2a2a]/60 border-t border-gray-100 dark:border-[#2a2a2a]/60">
      <div v-for="i in 6" :key="i" class="flex items-center gap-3 py-3.5">
        <div class="w-9 h-9 rounded-xl bg-gray-100 dark:bg-[#222] animate-pulse flex-shrink-0" />
        <div class="flex-1 space-y-1.5">
          <div class="h-2.5 w-2/5 rounded bg-gray-100 dark:bg-[#222] animate-pulse" />
          <div class="h-2 w-4/5 rounded bg-gray-100 dark:bg-[#222] animate-pulse" />
        </div>
      </div>
    </div>

    <div v-else-if="grouped.length > 0">
      <div v-for="grp in grouped" :key="grp.key" class="pt-3">
        <button
          class="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-gray-400 dark:text-[#8e8e8e] hover:text-gray-600 dark:hover:text-[#d4d4d4] transition-colors cursor-pointer bg-transparent border-0 p-0 mb-1"
          @click="toggleGroup(grp.key)"
        >
          <WikuIcon :name="collapsed[grp.key] ? 'chevron-right' : 'chevron-down'" size="11" />
          {{ grp.label }}
          <span class="text-gray-300 dark:text-[#555]">({{ grp.items.length }})</span>
        </button>

        <div v-show="!collapsed[grp.key]" class="divide-y divide-gray-100 dark:divide-[#2a2a2a]/60 border-t border-gray-100 dark:border-[#2a2a2a]/60">
          <div
            v-for="notif in grp.items"
            :key="notif.id"
            class="group flex items-start gap-3 py-3 px-2 -mx-2 rounded-lg transition-colors cursor-pointer"
            :class="notif.readAt ? 'hover:bg-gray-50 dark:hover:bg-white/[0.03]' : 'bg-primary/[0.03] hover:bg-primary/[0.06] dark:bg-primary/[0.06] dark:hover:bg-primary/[0.09]'"
            role="button"
            tabindex="0"
            @click="viewDetail(notif)"
            @keydown.enter="viewDetail(notif)"
          >
            <div class="w-9 h-9 rounded-xl flex-shrink-0 flex items-center justify-center" :class="notifColor(notif.slug)">
              <WikuIcon :name="notifIcon(notif.slug)" size="16" />
            </div>

            <div class="flex-1 min-w-0">
              <div class="flex items-start justify-between gap-3">
                <p class="text-xs font-semibold leading-snug" :class="notif.readAt ? 'text-gray-500 dark:text-[#8e8e8e] font-medium' : 'text-gray-900 dark:text-[#d4d4d4]'">
                  {{ notif.title }}
                </p>
                <span class="flex-shrink-0 text-[10px] text-gray-400 dark:text-[#666] mt-0.5">{{ dateLabel(notif.createdAt) === "Hari ini" ? timeLabel(notif.createdAt) : formatDate(notif.createdAt, "DD MMM, HH:mm") }}</span>
              </div>
              <p class="mt-0.5 text-[11px] leading-relaxed text-gray-500 dark:text-[#8e8e8e] line-clamp-2">{{ stripHtml(notif.description) }}</p>
            </div>

            <div class="flex items-center gap-2 flex-shrink-0 mt-0.5">
              <span v-if="!notif.readAt" class="w-2 h-2 rounded-full bg-primary" title="Belum dibaca" />
              <button
                class="p-1.5 rounded-md text-gray-300 dark:text-[#555] hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all cursor-pointer bg-transparent border-0"
                title="Hapus notifikasi"
                @click.stop="deleteNotification(notif)"
              >
                <WikuIcon name="trash-2" size="13" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div v-if="totalPages > 1" class="flex flex-wrap items-center justify-between gap-2 mt-4 pt-3 border-t border-gray-100 dark:border-[#2a2a2a]">
        <span class="text-[11px] text-gray-400 dark:text-[#8e8e8e]">Halaman {{ page }} dari {{ totalPages }} · {{ totalRows }} notifikasi</span>
        <div class="flex items-center gap-1">
          <button class="px-2 py-1 rounded text-xs hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed bg-transparent border-0 cursor-pointer text-gray-600 dark:text-[#a3a3a3]" :disabled="page === 1" @click="goPage(page - 1)">&lsaquo;</button>
          <button
            v-for="p in totalPages"
            :key="p"
            class="px-2 py-1 rounded min-w-[24px] text-center text-xs border-0 cursor-pointer"
            :class="p === page ? 'bg-primary text-white' : 'text-gray-600 dark:text-[#a3a3a3] hover:bg-gray-100 dark:hover:bg-[#222]'"
            @click="goPage(p)"
          >{{ p }}</button>
          <button class="px-2 py-1 rounded text-xs hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed bg-transparent border-0 cursor-pointer text-gray-600 dark:text-[#a3a3a3]" :disabled="page === totalPages" @click="goPage(page + 1)">&rsaquo;</button>
        </div>
      </div>
    </div>

    <div v-else class="flex flex-col items-center justify-center py-20">
      <div class="w-16 h-16 rounded-2xl bg-gray-100 dark:bg-[#222] flex items-center justify-center mb-4">
        <WikuIcon name="bell-off" size="26" class="text-gray-300 dark:text-[#555]" />
      </div>
      <p class="text-sm font-medium text-gray-500 dark:text-[#8e8e8e]">
        {{ filter === "unread" ? "Semua notifikasi sudah dibaca" : "Tidak ada notifikasi" }}
      </p>
      <p class="text-[11px] text-gray-400 dark:text-[#666] mt-1">
        {{ filter === "unread" ? "Anda tidak ketinggalan apa pun." : "Notifikasi baru akan muncul di sini." }}
      </p>
    </div>
  </div>
</template>
