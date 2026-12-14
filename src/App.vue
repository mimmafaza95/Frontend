<script setup>
import { onMounted, onUnmounted, watch } from "vue";
import { RouterView } from "vue-router";
import WToast from "@/components/ui/WToast.vue";
import WConfirm from "@/components/ui/WConfirm.vue";
import { useBrandingStore } from "@/store/branding";
import { useToastStore } from "@/stores/toast";
import socket from "@/service/Socket.js";

const branding = useBrandingStore();
const toast = useToastStore();

onMounted(() => branding.init());

watch(() => branding.name, () => branding.applyHead());
watch(() => branding.logo, () => branding.applyHead());

// ─── Toast Notifikasi Down / Up (global) ───────────────────────────
// Event dari webhook session MikroTik. Payload tanpa sessionEvent
// (refresh polling lama) diabaikan di sini — refresh tabel urusan CustomerTab.
// Semua event dalam window 5 detik DIGABUNG jadi maksimal 1 toast (anti-spam).
const SESSION_TOAST_WINDOW_MS = 5000;
let sessionToastBuffer = [];
let sessionToastTimer = null;

const formatDurationShort = (sec) => {
  let total = Number(sec);
  if (!total || isNaN(total) || total < 0) return null;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}j ${m}m`;
  if (m > 0) return `${m}m ${s}d`;
  return `${s}d`;
};

const flushSessionToasts = () => {
  sessionToastTimer = null;
  const batch = sessionToastBuffer;
  sessionToastBuffer = [];
  if (!batch.length) return;

  const downs = batch.filter((e) => e.sessionEvent === "down");
  const ups = batch.filter((e) => e.sessionEvent === "up");

  // Kombinasi down + up dalam window yang sama → 1 toast gabungan
  if (downs.length && ups.length) {
    toast.warn(
      `${downs.length} terputus, ${ups.length} terhubung`,
      [
        ...downs.slice(0, 3).map((e) => `↓ ${e.member?.name || e.member?.username}`),
        ...ups.slice(0, 3).map((e) => `↑ ${e.member?.name || e.member?.username}`),
        downs.length + ups.length > 6
          ? `, +${downs.length + ups.length - 6} lainnya`
          : "",
      ]
        .filter(Boolean)
        .join(", "),
      6000,
    );
    return;
  }

  if (downs.length) {
    if (downs.length === 1) {
      const e = downs[0];
      const dur = formatDurationShort(e.durationSec);
      toast.warn(
        "Pelanggan Terputus",
        `${e.member?.name || e.member?.username} (${e.member?.customerCode || "-"})${dur ? ` — durasi ${dur}` : ""}`,
        6000,
      );
    } else {
      const names = downs
        .slice(0, 5)
        .map((e) => e.member?.name || e.member?.username)
        .join(", ");
      toast.warn(
        `${downs.length} pelanggan terputus`,
        `${names}${downs.length > 5 ? `, +${downs.length - 5} lainnya` : ""}`,
        6000,
      );
    }
    return;
  }

  // Hanya up
  if (ups.length === 1) {
    const e = ups[0];
    toast.success(
      "Pelanggan Terhubung",
      `${e.member?.name || e.member?.username} (${e.member?.customerCode || "-"})`,
      6000,
    );
  } else {
    const names = ups
      .slice(0, 5)
      .map((e) => e.member?.name || e.member?.username)
      .join(", ");
    toast.success(
      `${ups.length} pelanggan terhubung`,
      `${names}${ups.length > 5 ? `, +${ups.length - 5} lainnya` : ""}`,
      6000,
    );
  }
};

const onMemberSessionEvent = (payload) => {
  if (!payload?.sessionEvent) return; // payload refresh → diabaikan
  sessionToastBuffer.push(payload);
  if (!sessionToastTimer) {
    sessionToastTimer = setTimeout(flushSessionToasts, SESSION_TOAST_WINDOW_MS);
  }
};
// ─── END Toast Notifikasi ──────────────────────────────────────────

onMounted(() => {
  socket.on("member:status:update", onMemberSessionEvent);
});

onUnmounted(() => {
  socket.off("member:status:update", onMemberSessionEvent);
  if (sessionToastTimer) {
    clearTimeout(sessionToastTimer);
    sessionToastTimer = null;
  }
});
</script>

<template>
  <WToast />
  <WConfirm />
  <RouterView />
</template>
