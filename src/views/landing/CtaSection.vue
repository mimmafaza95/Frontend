<script setup>
import { computed } from "vue";
import WikuIcon from "@/components/WikuIcon.vue";
import { BRAND, scrollToId } from "./brand";
import { useLandingStore } from "@/store/landing";

const landing = useLandingStore();
const c = computed(() => landing.section("cta"));
</script>

<template>
  <section id="kontak" class="py-20 sm:py-24 bg-white">
    <div class="max-w-7xl mx-auto px-4 sm:px-6">
      <div v-reveal class="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy-dark via-navy to-navy-light px-6 sm:px-12 py-16 text-center">
        <div class="pointer-events-none absolute -top-20 -left-20 w-72 h-72 rounded-full bg-accent/25 blur-3xl" />
        <div class="pointer-events-none absolute -bottom-24 -right-16 w-80 h-80 rounded-full bg-primary/40 blur-3xl" />
        <div class="pointer-events-none absolute inset-0 opacity-[0.08]" style="background-image: radial-gradient(#fff 1px, transparent 1px); background-size: 26px 26px;" />

        <div class="relative">
          <h2 class="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white mb-4">{{ c.title }}</h2>
          <p class="text-white/70 max-w-xl mx-auto mb-9">{{ c.subtitle }}</p>

          <div class="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              class="inline-flex items-center gap-2 bg-accent text-white px-8 py-3.5 rounded-xl font-bold hover:bg-accent-hover transition-all shadow-xl shadow-accent/30 cursor-pointer border-none"
              @click="scrollToId('coverage')"
            >
              {{ c.ctaPrimary }}
              <WikuIcon name="arrow-right" size="18" />
            </button>
            <a
              :href="BRAND.whatsapp"
              target="_blank"
              rel="noopener"
              class="inline-flex items-center gap-2 bg-white/5 text-white px-8 py-3.5 rounded-xl font-bold border border-white/20 hover:bg-white/10 transition-colors"
            >
              <WikuIcon name="phone" size="17" />
              {{ c.ctaSecondary }}
            </a>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
