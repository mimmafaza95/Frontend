<script setup>
import { computed } from "vue";
import WikuIcon from "@/components/WikuIcon.vue";
import { useLandingStore } from "@/store/landing";

const landing = useLandingStore();
const c = computed(() => landing.section("trust"));

// Ikon per item (index-based, fallback ke activity)
const icons = ["activity", "gauge", "headset", "shield-check"];
function iconFor(i) {
  return icons[i % icons.length];
}
</script>

<template>
  <section class="py-20 sm:py-24 bg-white">
    <div class="max-w-7xl mx-auto px-4 sm:px-6">
      <div v-reveal class="text-center max-w-2xl mx-auto mb-14">
        <h2 class="text-3xl sm:text-4xl font-extrabold text-navy mb-3">{{ c.title }}</h2>
        <p class="text-gray-500">{{ c.subtitle }}</p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div
          v-for="(v, i) in c.values"
          :key="v.title"
          v-reveal="{ delay: i * 80 }"
          class="group bg-gray-50 rounded-2xl p-6 border border-gray-100 hover:border-accent/40 hover:shadow-lg hover:shadow-accent/10 hover:-translate-y-1 transition-all"
        >
          <div class="w-12 h-12 rounded-xl bg-navy flex items-center justify-center mb-4 group-hover:bg-accent transition-colors">
            <WikuIcon :name="iconFor(i)" size="22" color="white" />
          </div>
          <h3 class="text-base font-bold text-navy mb-1.5">{{ v.title }}</h3>
          <p class="text-sm text-gray-500 leading-relaxed">{{ v.desc }}</p>
        </div>
      </div>
    </div>
  </section>
</template>
