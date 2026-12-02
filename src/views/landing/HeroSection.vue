<script setup>
import { computed } from "vue";
import WikuIcon from "@/components/WikuIcon.vue";
import { BRAND, scrollToId } from "./brand";
import { useLandingStore } from "@/store/landing";

const landing = useLandingStore();
const c = computed(() => landing.section("hero"));

// Teks judul mendukung highlight: kata di dalam [bracket] jadi warna accent.
// HTML di-escape dulu agar aman, baru bracket dikonversi jadi <span>.
function highlight(text) {
  const esc = String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return esc.replace(/\[(.+?)\]/g, '<span class="text-accent">$1</span>');
}

const trust = [
  { icon: "gauge", label: "Fast" },
  { icon: "activity", label: "Stable" },
  { icon: "shield-check", label: "Reliable" },
];
</script>

<template>
  <section id="home" class="relative overflow-hidden flex items-center min-h-[92vh] bg-navy-dark">
    <!-- Background image -->
    <div
      class="absolute inset-0 bg-cover bg-center"
      :style="{ backgroundImage: `url(${BRAND.hero})` }"
      aria-hidden="true"
    />
    <!-- Overlays for legibility -->
    <div class="absolute inset-0 bg-navy/50" aria-hidden="true" />
    <div class="absolute inset-0 bg-gradient-to-r from-navy-dark via-navy/85 to-transparent" aria-hidden="true" />

    <div class="relative w-full max-w-7xl mx-auto px-4 sm:px-6 py-28 sm:py-32">
      <div v-reveal class="max-w-xl text-center lg:text-left mx-auto lg:mx-0">
        <span class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/15 text-white/90 text-xs font-bold tracking-wide mb-6">
          <span class="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
          {{ BRAND.tagline }} · {{ BRAND.parent }}
        </span>

        <h1 class="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.05] text-white mb-5">
          <span v-html="highlight(c.title1)" /><br class="hidden sm:block" />
          <span v-html="highlight(c.title2)" />
        </h1>

        <p class="text-base sm:text-lg text-white/75 max-w-xl mx-auto lg:mx-0 leading-relaxed mb-8">
          {{ c.subtitle }}
        </p>

        <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 mb-10">
          <button
            class="inline-flex items-center justify-center gap-2 bg-accent text-white px-7 py-3.5 rounded-xl font-bold hover:bg-accent-hover transition-all shadow-xl shadow-accent/30 hover:shadow-accent/50 cursor-pointer border-none"
            @click="scrollToId('paket')"
          >
            {{ c.ctaPrimary }}
            <WikuIcon name="arrow-right" size="18" />
          </button>
          <button
            class="inline-flex items-center justify-center gap-2 bg-white/10 text-white px-7 py-3.5 rounded-xl font-bold border border-white/25 hover:bg-white/20 transition-colors cursor-pointer backdrop-blur-sm"
            @click="scrollToId('paket')"
          >
            {{ c.ctaSecondary }}
          </button>
        </div>

        <div class="flex items-center justify-center lg:justify-start gap-5 sm:gap-8">
          <template v-for="(t, i) in trust" :key="t.label">
            <div class="flex items-center gap-2">
              <WikuIcon :name="t.icon" size="18" class="text-accent" />
              <span class="text-sm font-semibold text-white/90">{{ t.label }}</span>
            </div>
            <span v-if="i < trust.length - 1" class="w-px h-5 bg-white/25" />
          </template>
        </div>
      </div>
    </div>
  </section>
</template>
