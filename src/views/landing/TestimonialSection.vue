<script setup>
import { computed } from "vue";
import WikuIcon from "@/components/WikuIcon.vue";
import { useLandingStore } from "@/store/landing";

const landing = useLandingStore();
const c = computed(() => landing.section("testimonial"));
</script>

<template>
  <section class="py-20 sm:py-24 bg-white">
    <div class="max-w-7xl mx-auto px-4 sm:px-6">
      <div v-reveal class="text-center max-w-2xl mx-auto mb-14">
        <h2 class="text-3xl sm:text-4xl font-extrabold text-navy">{{ c.title }}</h2>
        <p class="text-gray-500 mt-3">{{ c.subtitle }}</p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
        <figure
          v-for="(t, i) in c.items"
          :key="i"
          v-reveal="{ delay: i * 100 }"
          class="rounded-2xl border border-gray-100 bg-gray-50 p-7 hover:border-accent/40 hover:shadow-lg hover:shadow-accent/5 transition-all"
        >
          <div class="flex gap-1 mb-4 text-accent">
            <WikuIcon v-for="n in 5" :key="n" name="star" size="16" />
          </div>
          <blockquote class="text-sm text-gray-600 leading-relaxed">"{{ t.quote }}"</blockquote>
          <figcaption class="mt-5 flex items-center gap-3">
            <div class="w-10 h-10 rounded-full bg-navy flex items-center justify-center text-white text-sm font-bold">
              {{ (t.name || "").charAt(0) }}
            </div>
            <div>
              <p class="text-sm font-bold text-navy">{{ t.name }}</p>
              <p class="text-[11px] text-gray-400">{{ t.role }}</p>
            </div>
          </figcaption>
        </figure>
      </div>
    </div>
  </section>
</template>
