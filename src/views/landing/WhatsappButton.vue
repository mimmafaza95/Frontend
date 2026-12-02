<script setup>
import WikuIcon from "@/components/WikuIcon.vue";
import { BRAND } from "./brand";
</script>

<template>
  <a
    :href="BRAND.whatsapp"
    target="_blank"
    rel="noopener"
    aria-label="Hubungi kami via WhatsApp"
    class="fixed bottom-5 right-5 z-40 group flex items-center gap-2 bg-[#25D366] text-white pl-3 pr-4 py-3 rounded-full shadow-xl shadow-[#25D366]/30 hover:shadow-[#25D366]/50 hover:scale-105 transition-all"
  >
    <span class="absolute inset-0 rounded-full bg-[#25D366] animate-ping opacity-20" />
    <WikuIcon name="bi-whatsapp" size="22" />
    <span class="hidden sm:inline text-sm font-bold">Chat WhatsApp</span>
  </a>
</template>
