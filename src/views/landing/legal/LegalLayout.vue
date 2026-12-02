<script setup>
import Navbar from "../Navbar.vue";
import FooterSection from "../FooterSection.vue";

defineProps({
  title: { type: String, required: true },
  updated: { type: String, default: "28 Oktober 2026" },
});
</script>

<template>
  <div class="font-sans antialiased bg-white min-h-screen flex flex-col">
    <Navbar />
    <main class="flex-1 pt-28 sm:pt-32 pb-16 sm:pb-24">
      <div class="max-w-4xl mx-auto px-4 sm:px-6">
        <h1 class="text-3xl sm:text-4xl font-extrabold text-navy">{{ title }}</h1>
        <p class="mt-2 text-xs sm:text-sm text-gray-500">Terakhir diperbarui: {{ updated }}</p>
        <div class="mt-8 sm:mt-12 space-y-8 sm:space-y-10">
          <slot />
        </div>
      </div>
    </main>
    <FooterSection />
  </div>
</template>
