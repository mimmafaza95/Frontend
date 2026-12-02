<script setup>
import { computed } from "vue";
import WikuIcon from "@/components/WikuIcon.vue";
import { useLandingStore } from "@/store/landing";

const landing = useLandingStore();
const c = computed(() => landing.section("audience"));

// Ikon per kategori (index-based, fallback ke users)
const icons = ["home", "briefcase", "users"];
function iconFor(i) {
  return icons[i % icons.length];
}
</script>

<template>
  <section class="py-20 sm:py-24 bg-white">
    <div class="max-w-7xl mx-auto px-4 sm:px-6">
      <div v-reveal class="text-center max-w-2xl mx-auto mb-14">
        <h2 class="text-3xl sm:text-4xl font-extrabold text-navy">{{ c.title }}</h2>
        <p class="text-gray-500 mt-3">{{ c.subtitle }}</p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div
          v-for="(cat, i) in c.categories"
          :key="cat.key"
          v-reveal="{ delay: i * 100 }"
          class="rounded-3xl border border-gray-100 bg-gray-50 p-7 hover:border-accent/40 hover:shadow-xl hover:shadow-accent/5 transition-all"
        >
          <div class="w-14 h-14 rounded-2xl bg-navy flex items-center justify-center mb-5">
            <WikuIcon :name="iconFor(i)" size="26" color="white" />
          </div>
          <span class="text-xs font-bold tracking-[0.3em] text-accent">{{ cat.key }}</span>
          <h3 class="text-xl font-extrabold text-navy mt-1 mb-5">{{ cat.label }}</h3>
          <ul class="space-y-3">
            <li v-for="item in cat.items" :key="item" class="flex items-center gap-2.5 text-sm text-gray-600">
              <WikuIcon name="check-circle" size="16" class="text-accent flex-shrink-0" />
              <span>{{ item }}</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>
