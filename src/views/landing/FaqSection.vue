<script setup>
import { ref, computed } from "vue";
import WikuIcon from "@/components/WikuIcon.vue";
import { useLandingStore } from "@/store/landing";

const landing = useLandingStore();
const c = computed(() => landing.section("faq"));

const openIndex = ref(0);

function toggle(i) {
  openIndex.value = openIndex.value === i ? null : i;
}
</script>

<template>
  <section id="faq" class="py-20 sm:py-24 bg-gray-50">
    <div class="max-w-3xl mx-auto px-4 sm:px-6">
      <div v-reveal class="text-center mb-12">
        <h2 class="text-3xl sm:text-4xl font-extrabold text-navy">{{ c.title }}</h2>
        <p class="text-gray-500 mt-3">{{ c.subtitle }}</p>
      </div>

      <div class="space-y-3">
        <div
          v-for="(faq, i) in c.items"
          :key="i"
          v-reveal="{ delay: i * 40 }"
          class="border rounded-2xl overflow-hidden bg-white transition-all"
          :class="openIndex === i ? 'border-accent/30 shadow-sm' : 'border-gray-200'"
        >
          <button
            class="w-full flex items-center justify-between gap-4 p-5 text-left hover:bg-gray-50 transition-colors cursor-pointer border-none bg-transparent"
            :aria-expanded="openIndex === i"
            @click="toggle(i)"
          >
            <span class="text-sm font-semibold text-navy">{{ faq.q }}</span>
            <span class="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 transition-colors" :class="openIndex === i ? 'bg-accent text-white' : 'bg-gray-100 text-gray-500'">
              <WikuIcon :name="openIndex === i ? 'minus' : 'plus'" size="14" />
            </span>
          </button>
          <div v-if="openIndex === i" class="px-5 pb-5 -mt-1">
            <p class="text-sm text-gray-500 leading-relaxed">{{ faq.a }}</p>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
