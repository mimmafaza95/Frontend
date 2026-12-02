<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { useRouter, useRoute } from "vue-router";
import { useAuthStore } from "@/store/auth";
import { useDarkMode } from "@/composables/useDarkMode";
import { toInisialName, diffForHumans, normalizeNotifRoute } from "@/service/Helper";
import SidebarIsp from "@/components/SidebarIsp.vue";
import WikuIcon from "@/components/WikuIcon.vue";
import ApiService from "@/service/ApiService";
import socket from "@/service/Socket.js";
import { playNotificationSound } from "@/service/NotificationSound";
import { useToastStore } from "@/stores/toast";

const router = useRouter();
const route = useRoute();
const auth = useAuthStore();
const toast = useToastStore();
const { isDark, toggle: toggleDark } = useDarkMode();
const collapsed = ref(false);
const railWidth = 48;
const panelWidth = ref(212);
const showUserMenu = ref(false);
const showNotif = ref(false);
const openHelp = ref(false);
const loading = ref(true);
const mobileOpen = ref(false);
const isImpersonating = ref(ApiService.isImpersonating());
const loadingRefreshMikrotik = ref(false);

const notifPageSize = ref(5);
const notifTotal = ref(0);
const notifLoading = ref(false);
let notifSocketIds = [];
let notifRefetchTimer = null;

const user = computed(() => auth.user);
const totalUnread = computed(() => auth.totalUnread);
const notifications = computed(() => auth.notifications);
const imageProfile = computed(() => auth.user?.user?.imageProfile || "");

function toggleSidebar() {
  if (window.innerWidth < 1024) {
    mobileOpen.value = !mobileOpen.value;
  } else {
    collapsed.value = !collapsed.value;
  }
}

function closeMobile() {
  mobileOpen.value = false;
}

function navigate(path) {
  if (path) router.push(path);
  showUserMenu.value = false;
  showNotif.value = false;
}

function doLogout() {
  auth.logout();
  router.push("/login");
}

async function loadNotifications() {
  if (notifLoading.value) return;
  notifLoading.value = true;
  try {
    const data = await auth.fetchNotifications({ page: 1, pageSize: notifPageSize.value });
    notifTotal.value = data?.data?.count || 0;
  } catch {
    notifTotal.value = 0;
  } finally {
    notifLoading.value = false;
  }
}

function toggleNotif() {
  showNotif.value = !showNotif.value;
  if (showNotif.value) loadNotifications();
}

async function markAllRead() {
  try {
    const res = await ApiService.post("notification/read_all");
    if (res.data?.success) {
      toast.success("Berhasil", res.data.message || "Notifikasi ditandai sudah dibaca", 3000);
      await loadNotifications();
    } else {
      toast.error("Gagal", res.data?.message || "Gagal menandai notifikasi", 4000);
    }
  } catch (e) {
    toast.error("Gagal", e.response?.data?.message || "Gagal menandai notifikasi", 4000);
  }
}

async function onNotifClick(n) {
  if (!n.readAt) {
    try {
      await ApiService.put(`notification/read/${n.id}`, {});
    } catch {}
  }
  const path = normalizeNotifRoute(n.route);
  showNotif.value = false;
  await loadNotifications();
  if (path) router.push(path);
}

function loadMoreNotifs() {
  notifPageSize.value += 5;
  loadNotifications();
}

function scheduleNotifRefetch() {
  if (notifRefetchTimer) clearTimeout(notifRefetchTimer);
  notifRefetchTimer = setTimeout(() => {
    loadNotifications();
  }, 800);
}

function onNotifEvent() {
  scheduleNotifRefetch();
  playNotificationSound();
}

function registerNotifSocket() {
  const ids = [
    auth.user?.user?.id,
    auth.user?.userId,
    Number(localStorage.getItem("userId")),
  ]
    .map((id) => Number(id))
    .filter((id) => id > 0);
  notifSocketIds = [...new Set(ids)];
  notifSocketIds.forEach((id) => {
    socket.on(`notification_${id}`, onNotifEvent);
  });
}

function unregisterNotifSocket() {
  notifSocketIds.forEach((id) => {
    socket.off(`notification_${id}`, onNotifEvent);
  });
  notifSocketIds = [];
  if (notifRefetchTimer) clearTimeout(notifRefetchTimer);
}

async function reloadMikrotik() {
  if (loadingRefreshMikrotik.value) return;
  loadingRefreshMikrotik.value = true;
  try {
    const res = await ApiService.query("isp/dashboard/resource_mikrotik");
    if (res.data?.success) {
      toast.success("Berhasil", "Data mikrotik berhasil dimuat ulang", 3000);
      window.dispatchEvent(new CustomEvent("isp:mikrotik-refreshed"));
    } else {
      toast.error("Gagal", res.data?.message || "Gagal memuat ulang data mikrotik", 4000);
    }
  } catch (e) {
    toast.error("Gagal", e.response?.data?.message || "Gagal memuat ulang data mikrotik", 4000);
  } finally {
    loadingRefreshMikrotik.value = false;
  }
}

const pageTitle = computed(() => {
  const name = String(route.name || "");
  return name
    .replace(/_/g, " ")
    .replace(/\b\w/g, c => c.toUpperCase());
});

onMounted(async () => {
  if (!ApiService.getToken()) {
    router.push("/login");
    return;
  }
  try {
    await auth.checkAuth();
  } catch {
    router.push("/login");
    return;
  }
  loadNotifications();
  registerNotifSocket();
  setTimeout(() => { loading.value = false; }, 600);
});

onUnmounted(() => {
  unregisterNotifSocket();
});
</script>

<template>
  <div v-if="loading" class="fixed inset-0 flex items-center justify-center bg-white dark:bg-[#111111] z-[9995]">
    <div class="text-center">
      <WikuIcon name="loader-2" size="32" class="text-primary mb-3 block mx-auto animate-spin" />
      <p class="text-sm text-gray-500 dark:text-slate-400">Memuat...</p>
    </div>
  </div>

  <div v-if="mobileOpen" class="fixed inset-0 bg-black/40 z-[9980] lg:hidden" @click="closeMobile" />

  <div class="flex h-screen overflow-hidden bg-gray-50 dark:bg-[#111111]">
    <SidebarIsp
      :collapsed="collapsed"
      :mobile-open="mobileOpen"
      :panel-width="panelWidth"
      @toggle="toggleSidebar"
      @close-mobile="closeMobile"
      @update:panel-width="panelWidth = $event"
    />

    <div class="flex-1 flex flex-col min-w-0">
      <header class="h-12 flex items-center justify-between px-4 bg-white dark:bg-[#181818] border-b border-gray-200 dark:border-[#2a2a2a] flex-shrink-0">
        <div class="flex items-center gap-3 h-full">
          <button @click="toggleSidebar" class="p-1 rounded text-gray-400 hover:text-gray-600 dark:text-[#8e8e8e] dark:hover:text-[#d4d4d4] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
            <WikuIcon name="menu" size="14" />
          </button>
          <div class="h-4 w-px bg-gray-200 dark:bg-[#2a2a2a]" />
          <div class="flex items-center gap-2 text-[11px] text-gray-400 dark:text-[#8e8e8e] min-w-0">
            <WikuIcon name="home" size="11" class="flex-shrink-0" />
            <WikuIcon name="chevron-right" size="9" class="flex-shrink-0" />
            <span class="font-medium text-gray-900 dark:text-[#d4d4d4] truncate">{{ pageTitle }}</span>
          </div>
        </div>

        <div class="flex items-center gap-3">
          <div class="hidden sm:flex items-center gap-1.5 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded px-2 py-0.5 text-[11px] text-gray-400 min-w-[160px]">
            <WikuIcon name="search" size="12" class="flex-shrink-0" />
            <span class="flex-1">Cari sesuatu...</span>
            <span class="text-[9px] text-gray-600">⌘K</span>
          </div>
          <button @click="reloadMikrotik" :disabled="loadingRefreshMikrotik" class="flex items-center gap-1.5 px-2 py-1 rounded text-[11px] font-medium text-gray-600 dark:text-[#a3a3a3] bg-white dark:bg-[#222] hover:bg-gray-100 dark:hover:bg-[#2a2a2a] border border-gray-200 dark:border-[#333] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed" title="Muat ulang data mikrotik">
            <WikuIcon :name="loadingRefreshMikrotik ? 'loader-2' : 'refresh-cw'" size="13" :class="loadingRefreshMikrotik ? 'animate-spin' : ''" />
            <span class="hidden sm:inline">{{ loadingRefreshMikrotik ? 'Memuat...' : 'Muat Ulang' }}</span>
          </button>
          <div class="relative">
            <button class="p-1 rounded text-gray-400 hover:text-gray-600 dark:hover:text-[#d4d4d4] bg-transparent hover:bg-gray-100 dark:hover:bg-[#222] border-none transition-colors cursor-pointer" title="Notifikasi" @click="toggleNotif">
              <span class="relative">
                <WikuIcon name="bell" size="20" />
                <span v-if="totalUnread > 0" class="absolute -top-1 -right-1 min-w-3.5 h-3.5 px-0.5 flex items-center justify-center bg-red-500 text-white text-[7px] font-bold rounded-full">{{ totalUnread > 9 ? '9+' : totalUnread }}</span>
              </span>
            </button>
            <div v-if="showNotif" @click="showNotif = false" class="fixed inset-0 z-[9988]" />
            <div v-if="showNotif" class="absolute right-0 top-full mt-1 w-80 max-w-[calc(100vw-2rem)] bg-white dark:bg-[#181818] rounded-lg shadow-lg border border-gray-200 dark:border-[#2a2a2a] z-[9990]">
              <div class="flex items-center justify-between px-3 py-2 border-b border-gray-100 dark:border-[#2a2a2a]">
                <span class="text-xs font-semibold text-gray-900 dark:text-[#d4d4d4]">Notifikasi</span>
                <button v-if="notifications.length" class="text-[10px] font-medium text-primary hover:underline bg-transparent border-0 cursor-pointer p-0" @click="markAllRead">Tandai semua dibaca</button>
              </div>
              <div class="max-h-72 overflow-y-auto">
                <div v-if="notifLoading && notifications.length === 0" class="py-6 text-center">
                  <WikuIcon name="loader-2" size="16" class="text-gray-300 dark:text-[#555] mb-2 block mx-auto animate-spin" />
                  <p class="text-[11px] text-gray-400 dark:text-[#8e8e8e]">Memuat notifikasi...</p>
                </div>
                <div v-else-if="notifications.length === 0" class="py-6 text-center">
                  <WikuIcon name="inbox" size="20" class="text-gray-300 dark:text-[#555] mb-2 block mx-auto" />
                  <p class="text-[11px] text-gray-400 dark:text-[#8e8e8e]">Belum ada notifikasi</p>
                </div>
                <template v-else>
                  <button v-for="n in notifications" :key="n.id" class="w-full flex items-start gap-2 px-3 py-2 hover:bg-gray-50 dark:hover:bg-[#222]/50 border-b border-gray-50 dark:border-[#2a2a2a]/50 last:border-0 text-left bg-transparent border-x-0 border-t-0 cursor-pointer" @click="onNotifClick(n)">
                    <div class="w-1.5 h-1.5 mt-1.5 rounded-full flex-shrink-0" :class="n.readAt ? 'bg-gray-300 dark:bg-[#444]' : 'bg-primary'" />
                    <div class="flex-1 min-w-0">
                      <div class="flex items-center gap-2">
                        <p class="text-[11px] font-medium truncate" :class="n.readAt ? 'text-gray-500 dark:text-[#8e8e8e]' : 'text-gray-900 dark:text-[#d4d4d4]'">{{ n.title }}</p>
                        <span class="text-[9px] text-gray-400 dark:text-[#666] flex-shrink-0">{{ diffForHumans(n.createdAt) }}</span>
                      </div>
                      <p class="text-[10px] text-gray-400 dark:text-[#8e8e8e] truncate" v-html="n.description"></p>
                    </div>
                  </button>
                  <button v-if="notifications.length < notifTotal" class="w-full py-2 text-[10px] font-medium text-primary hover:bg-gray-50 dark:hover:bg-[#222]/50 bg-transparent border-0 cursor-pointer" :disabled="notifLoading" @click="loadMoreNotifs">
                    {{ notifLoading ? 'Memuat...' : 'Muat lebih banyak' }}
                  </button>
                </template>
              </div>
              <div class="px-3 py-2 border-t border-gray-100 dark:border-[#2a2a2a] text-right">
                <button class="text-[10px] font-medium text-primary hover:underline bg-transparent border-0 cursor-pointer p-0" @click="navigate('/notification')">Lihat semua</button>
              </div>
            </div>
          </div>

          <div class="relative">
            <button @click="showUserMenu = !showUserMenu" class="p-0 rounded-full text-gray-400 hover:text-gray-600 dark:text-[#8e8e8e] dark:hover:text-[#d4d4d4] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
              <img v-if="imageProfile" :src="imageProfile" :alt="user?.user?.name || user?.name" class="w-6 h-6 rounded-full object-cover" @error="($event.target.style.display = 'none')" />
              <div v-else class="w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center text-[9px] font-semibold">{{ toInisialName(user?.user?.name || user?.name) }}</div>
            </button>
            <div v-if="showUserMenu" @click="showUserMenu = false" class="fixed inset-0 z-[9988]" />
            <div v-if="showUserMenu" class="absolute right-0 top-full mt-1 w-48 bg-white dark:bg-[#181818] rounded-lg shadow-lg border border-gray-200 dark:border-[#2a2a2a] py-1 z-[9990]">
              <div class="flex items-center gap-2 px-3 py-1.5 border-b border-gray-100 dark:border-[#2a2a2a]">
                <img v-if="imageProfile" :src="imageProfile" :alt="user?.user?.name || user?.name" class="w-7 h-7 rounded-full object-cover flex-shrink-0" @error="($event.target.style.display = 'none')" />
                <div v-else class="w-7 h-7 rounded-full bg-primary text-white flex items-center justify-center text-[9px] font-semibold flex-shrink-0">{{ toInisialName(user?.user?.name || user?.name) }}</div>
                <div class="min-w-0">
                  <p class="text-[11px] font-medium text-gray-900 dark:text-[#d4d4d4] truncate">{{ user?.user?.name || user?.name }}</p>
                  <p class="text-[10px] text-gray-400 dark:text-[#8e8e8e] truncate">{{ user?.user?.email || user?.email }}</p>
                </div>
              </div>
              <button @click="navigate('/setting'); showUserMenu = false" class="w-full flex items-center gap-2 h-7 px-3 text-[11px] text-gray-700 dark:text-[#a3a3a3] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
                <WikuIcon name="settings" size="12" /><span>Pengaturan</span>
              </button>
              <hr class="my-0.5 border-gray-100 dark:border-[#2a2a2a]">
              <button @click="doLogout(); showUserMenu = false" class="w-full flex items-center gap-2 h-7 px-3 text-[11px] text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors cursor-pointer border-0 bg-transparent">
                <WikuIcon name="log-out" size="12" /><span>Keluar</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <div v-if="isImpersonating" class="flex items-center justify-center gap-2 px-4 py-1.5 text-[11px] font-medium bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border-b border-amber-200 dark:border-amber-800 flex-shrink-0">
        <WikuIcon name="shield-alert" size="12" />
        <span>Mode Impersonasi — Anda masuk sebagai {{ user?.user?.name || user?.name }}</span>
      </div>

      <main class="flex-1 overflow-y-auto bg-gray-50 dark:bg-[#111111]">
        <router-view />
      </main>
    </div>
  </div>

  <Teleport to="body">
    <div v-if="openHelp" class="fixed inset-0 z-[9995] flex items-center justify-center">
      <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-[#181818] rounded-lg shadow-xl border border-gray-200 dark:border-[#2a2a2a] w-full max-w-lg mx-4 overflow-hidden">
        <div class="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-[#2a2a2a]">
          <h2 class="text-sm font-semibold text-gray-900 dark:text-[#d4d4d4]">Butuh bantuan?</h2>
          <button @click="openHelp = false" class="p-1 rounded text-gray-400 hover:text-gray-600 dark:hover:text-[#d4d4d4] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
            <WikuIcon name="x" size="14" />
          </button>
        </div>
        <div class="p-4">
          <div class="flex flex-wrap items-center justify-center gap-3">
            <a target="_blank" href="https://wa.me/6285177833891" class="flex items-center gap-2 text-gray-600 dark:text-[#a3a3a3] border border-gray-200 dark:border-[#2a2a2a] p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-[#222] transition-colors">
              <WikuIcon name="message-circle" size="20" class="text-green-500" /><span class="text-sm font-medium">Chat Admin</span>
            </a>
            <a target="_blank" href="https://chat.whatsapp.com/LMXA280dwsS8hHPEObrYoA" class="flex items-center gap-2 text-gray-600 dark:text-[#a3a3a3] border border-gray-200 dark:border-[#2a2a2a] p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-[#222] transition-colors">
              <WikuIcon name="message-circle" size="20" class="text-green-500" /><span class="text-sm font-medium">Gabung Group</span>
            </a>
            <a target="_blank" href="https://youtube.com/@WikuID" class="flex items-center gap-2 text-gray-600 dark:text-[#a3a3a3] border border-gray-200 dark:border-[#2a2a2a] p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-[#222] transition-colors">
              <WikuIcon name="youtube" size="20" class="text-red-500" /><span class="text-sm font-medium">Tutorial</span>
            </a>
            <a target="_blank" href="https://www.facebook.com/profile.php?id=61566048668862" class="flex items-center gap-2 text-gray-600 dark:text-[#a3a3a3] border border-gray-200 dark:border-[#2a2a2a] p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-[#222] transition-colors">
              <WikuIcon name="facebook" size="20" class="text-blue-500" /><span class="text-sm font-medium">Follow</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
