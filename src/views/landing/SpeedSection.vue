<script setup>
import { computed } from "vue";
import WikuIcon from "@/components/WikuIcon.vue";
import { useLandingStore } from "@/store/landing";

const landing = useLandingStore();
const c = computed(() => landing.section("speed"));

const flow = [
  { icon: "globe", title: "Internet" },
  { icon: "router", title: "Router" },
  { icon: "home", title: "Home / Business" },
];
</script>

<template>
  <section class="py-20 sm:py-24 bg-gradient-to-br from-navy to-navy-light relative overflow-hidden">
    <div class="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[36rem] h-[36rem] rounded-full bg-accent/10 blur-3xl" />

    <div class="relative max-w-7xl mx-auto px-4 sm:px-6">
      <div v-reveal class="text-center max-w-2xl mx-auto mb-16">
        <h2 class="text-3xl sm:text-4xl font-extrabold text-white">{{ c.title }}</h2>
        <p class="text-white/60 mt-3">{{ c.subtitle }}</p>
      </div>

      <!-- Flow -->
      <div v-reveal class="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-8 mb-16">
        <template v-for="(f, i) in flow" :key="f.title">
          <div class="flex flex-col items-center gap-3">
            <div class="w-20 h-20 rounded-2xl bg-white/5 border border-white/15 flex items-center justify-center">
              <WikuIcon :name="f.icon" size="30" class="text-accent" />
            </div>
            <span class="text-sm font-semibold text-white/85">{{ f.title }}</span>
          </div>
          <WikuIcon
            v-if="i < flow.length - 1"
            name="arrow-right"
            size="22"
            class="text-accent/70 rotate-90 sm:rotate-0"
          />
        </template>
      </div>

      <!-- Stats -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-5 max-w-4xl mx-auto">
        <div v-for="(s, i) in c.stats" :key="s.label" v-reveal="{ delay: i * 100 }" class="text-center rounded-2xl bg-white/5 border border-white/10 py-8 px-4">
          <p class="text-3xl sm:text-4xl font-black text-accent">{{ s.value }}</p>
          <p class="text-sm text-white/70 mt-2">{{ s.label }}</p>
        </div>
      </div>
    </div>
  </section>
</template>
