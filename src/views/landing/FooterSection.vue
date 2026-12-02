<script setup>
import { RouterLink, useRoute, useRouter } from "vue-router";
import WikuIcon from "@/components/WikuIcon.vue";
import { BRAND, scrollToId } from "./brand";

const route = useRoute();
const router = useRouter();

const navLinks = [
  { label: "Tentang Kami", id: "keunggulan" },
  { label: "Paket Internet", id: "paket" },
  { label: "Coverage", id: "coverage" },
  { label: "FAQ", id: "faq" },
  { label: "Kontak", id: "kontak" },
];

// TODO: ganti dengan tautan media sosial resmi MY BGRIDGE
const socials = [
  { icon: "bi-whatsapp", label: "WhatsApp", href: BRAND.whatsapp },
  { icon: "bi-instagram", label: "Instagram", href: "#" },
  { icon: "bi-facebook", label: "Facebook", href: "#" },
];

function scrollToWhenReady(id, tries = 20) {
  if (document.getElementById(id)) {
    scrollToId(id);
  } else if (tries > 0) {
    setTimeout(() => scrollToWhenReady(id, tries - 1), 50);
  }
}

function go(id) {
  if (route.name !== "landing") {
    router.push({ name: "landing" }).then(() => scrollToWhenReady(id));
  } else {
    scrollToId(id);
  }
}
</script>

<template>
  <footer class="bg-navy-dark text-white/70 pt-16">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
      <div class="sm:col-span-2">
        <div class="flex items-center gap-2.5 mb-4">
          <img :src="BRAND.logo" :alt="BRAND.name" class="!h-14 w-auto object-contain" />
        </div>
        <p class="text-sm text-white/50 max-w-sm leading-relaxed">
          Layanan internet cepat, stabil, dan terpercaya untuk rumah, bisnis, dan komunitas.
          Bagian dari {{ BRAND.parent }}.
        </p>
        <div class="flex items-center gap-2 mt-5">
          <a
            v-for="s in socials"
            :key="s.label"
            :href="s.href"
            target="_blank"
            rel="noopener"
            :aria-label="s.label"
            class="w-9 h-9 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center hover:bg-accent hover:border-accent transition-colors"
          >
            <WikuIcon :name="s.icon" size="16" color="white" />
          </a>
        </div>
      </div>

      <div>
        <p class="text-xs font-bold uppercase tracking-widest text-white/40 mb-4">Navigasi</p>
        <ul class="flex flex-col gap-3">
          <li v-for="l in navLinks" :key="l.id">
            <button class="text-sm text-white/60 hover:text-accent transition-colors bg-transparent border-none cursor-pointer p-0" @click="go(l.id)">
              {{ l.label }}
            </button>
          </li>
        </ul>
      </div>

      <div>
        <p class="text-xs font-bold uppercase tracking-widest text-white/40 mb-4">Media Sosial</p>
        <ul class="flex flex-col gap-3">
          <li v-for="s in socials" :key="s.label">
            <a :href="s.href" target="_blank" rel="noopener" class="text-sm text-white/60 hover:text-accent transition-colors">
              {{ s.label }}
            </a>
          </li>
          <li>
            <RouterLink to="/login" class="text-sm text-white/60 hover:text-accent transition-colors">Masuk Dashboard</RouterLink>
          </li>
        </ul>
      </div>
    </div>

    <div class="border-t border-white/10 mt-14">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 py-7 flex flex-col sm:flex-row flex-wrap items-center justify-between gap-2 text-xs text-white/40">
        <p>&copy; 2026 {{ BRAND.name }}. All rights reserved.</p>
        <div class="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <RouterLink to="/privacy-policy" class="hover:text-accent transition-colors">Kebijakan Privasi</RouterLink>
          <RouterLink to="/terms-of-service" class="hover:text-accent transition-colors">Syarat &amp; Ketentuan</RouterLink>
        </div>
        <p>Powered by {{ BRAND.parent }}</p>
      </div>
    </div>
  </footer>
</template>
