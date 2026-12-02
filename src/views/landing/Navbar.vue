<script setup>
import { ref, onMounted, onUnmounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import WikuIcon from "@/components/WikuIcon.vue";
import { BRAND, NAV_LINKS, scrollToId } from "./brand";

const scrolled = ref(false);
const mobileOpen = ref(false);
const route = useRoute();
const router = useRouter();

function onScroll() {
  scrolled.value = window.scrollY > 40;
}

function scrollToWhenReady(id, tries = 20) {
  if (document.getElementById(id)) {
    scrollToId(id);
  } else if (tries > 0) {
    setTimeout(() => scrollToWhenReady(id, tries - 1), 50);
  }
}

function go(id) {
  mobileOpen.value = false;
  if (route.name !== "landing") {
    router.push({ name: "landing" }).then(() => scrollToWhenReady(id));
  } else {
    scrollToId(id);
  }
}

onMounted(() => window.addEventListener("scroll", onScroll, { passive: true }));
onUnmounted(() => window.removeEventListener("scroll", onScroll));
</script>

<template>
  <header
    class="fixed top-0 inset-x-0 z-50 transition-all duration-300"
    :class="scrolled || route.name !== 'landing' ? 'bg-navy/95 backdrop-blur-md shadow-lg shadow-navy/20 border-b border-white/10' : 'bg-transparent'"
  >
    <nav class="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between">
      <!-- Brand (logo lockup sudah memuat nama + tagline) -->
      <button class="flex items-center bg-transparent border-none cursor-pointer" @click="go('home')" :aria-label="`${BRAND.name} Home`">
        <img :src="BRAND.logo" :alt="BRAND.name" class="!h-12 sm:h-10 w-auto object-contain" />
      </button>

      <!-- Desktop menu -->
      <ul class="hidden lg:flex items-center gap-7">
        <li v-for="link in NAV_LINKS" :key="link.id">
          <button
            class="text-sm font-semibold text-white/75 hover:text-white transition-colors bg-transparent border-none cursor-pointer"
            @click="go(link.id)"
          >
            {{ link.label }}
          </button>
        </li>
      </ul>

      <!-- CTA -->
      <div class="flex items-center gap-3">
        <button
          class="hidden sm:inline-flex items-center gap-2 bg-accent text-white px-5 py-2.5 rounded-xl text-sm font-bold hover:bg-accent-hover transition-all shadow-lg shadow-accent/30 hover:shadow-accent/50 cursor-pointer border-none"
          @click="go('paket')"
        >
          Berlangganan Sekarang
        </button>
        <button
          class="lg:hidden w-10 h-10 flex items-center justify-center rounded-lg text-white hover:bg-white/10 transition-colors bg-transparent border-none cursor-pointer"
          @click="mobileOpen = !mobileOpen"
          aria-label="Menu"
        >
          <WikuIcon :name="mobileOpen ? 'x' : 'menu'" size="20" />
        </button>
      </div>
    </nav>

    <!-- Mobile menu -->
    <div v-if="mobileOpen" class="lg:hidden bg-navy border-t border-white/10 px-4 py-4">
      <ul class="flex flex-col gap-1">
        <li v-for="link in NAV_LINKS" :key="link.id">
          <button
            class="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-white/80 hover:bg-white/5 hover:text-white transition-colors bg-transparent border-none cursor-pointer"
            @click="go(link.id)"
          >
            {{ link.label }}
          </button>
        </li>
      </ul>
      <button
        class="w-full mt-3 bg-accent text-white px-5 py-3 rounded-xl text-sm font-bold hover:bg-accent-hover transition-colors cursor-pointer border-none"
        @click="go('paket')"
      >
        Berlangganan Sekarang
      </button>
    </div>
  </header>
</template>
