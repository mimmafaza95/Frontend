<script setup>
import { ref, computed } from "vue";
import WikuIcon from "@/components/WikuIcon.vue";
import { useToastStore } from "@/stores/toast";
import { useLandingStore } from "@/store/landing";

const toast = useToastStore();
const landing = useLandingStore();
const c = computed(() => landing.section("coverage"));
const sending = ref(false);

const form = ref({
  name: "",
  whatsappNo: "",
  address: "",
  kecamatan: "",
  kabupaten: "",
});

// Interaksi masih dummy. Hubungkan ke endpoint coverage saat sudah tersedia.
function submit() {
  sending.value = true;
  setTimeout(() => {
    sending.value = false;
    toast.success(c.value.successTitle, c.value.successMessage);
    form.value = { name: "", whatsappNo: "", address: "", kecamatan: "", kabupaten: "" };
  }, 700);
}

const inputClass =
  "w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm text-navy placeholder-gray-400 outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition";
</script>

<template>
  <section id="coverage" class="py-20 sm:py-24 bg-gray-50">
    <div class="max-w-7xl mx-auto px-4 sm:px-6">
      <div class="grid lg:grid-cols-2 gap-12 items-center">
        <!-- Form -->
        <div v-reveal>
          <span class="text-xs font-bold tracking-[0.3em] uppercase text-accent">{{ c.eyebrow }}</span>
          <h2 class="text-3xl sm:text-4xl font-extrabold text-navy mt-2 mb-3">{{ c.title }}</h2>
          <p class="text-gray-500 mb-8">{{ c.subtitle }}</p>

          <form class="space-y-4" @submit.prevent="submit">
            <div class="grid sm:grid-cols-2 gap-4">
              <input v-model="form.name" type="text" :class="inputClass" placeholder="Nama" required aria-label="Nama" />
              <input v-model="form.whatsappNo" type="tel" :class="inputClass" placeholder="Nomor WhatsApp" required aria-label="Nomor WhatsApp" />
            </div>
            <textarea v-model="form.address" rows="3" :class="inputClass + ' resize-none'" placeholder="Alamat lengkap" required aria-label="Alamat lengkap"></textarea>
            <div class="grid sm:grid-cols-2 gap-4">
              <input v-model="form.kecamatan" type="text" :class="inputClass" placeholder="Kecamatan" required aria-label="Kecamatan" />
              <input v-model="form.kabupaten" type="text" :class="inputClass" placeholder="Kabupaten / Kota" required aria-label="Kabupaten / Kota" />
            </div>
            <button
              type="submit"
              :disabled="sending"
              class="inline-flex items-center justify-center gap-2 bg-accent text-white px-7 py-3.5 rounded-xl font-bold hover:bg-accent-hover transition-all shadow-lg shadow-accent/30 disabled:opacity-60 cursor-pointer border-none"
            >
              <WikuIcon v-if="sending" name="loader-2" size="18" class="animate-spin" />
              <WikuIcon v-else name="map-pin" size="18" />
              {{ sending ? "Memeriksa..." : c.cta }}
            </button>
          </form>
        </div>

        <!-- Map illustration -->
        <div v-reveal="{ delay: 150 }" class="relative">
          <div class="relative rounded-3xl overflow-hidden border border-gray-200 bg-navy-dark shadow-2xl shadow-navy/20">
            <svg viewBox="0 0 600 460" class="w-full h-auto" role="img" aria-label="Ilustrasi peta jaringan MY BGRIDGE">
              <defs>
                <radialGradient id="glow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stop-color="#f58220" stop-opacity="0.55" />
                  <stop offset="100%" stop-color="#f58220" stop-opacity="0" />
                </radialGradient>
                <linearGradient id="mapbg" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#0a1b3d" />
                  <stop offset="100%" stop-color="#12295e" />
                </linearGradient>
              </defs>
              <rect width="600" height="460" fill="url(#mapbg)" />
              <g stroke="#ffffff" stroke-opacity="0.06">
                <path d="M0 80 H600 M0 160 H600 M0 240 H600 M0 320 H600 M0 400 H600" />
                <path d="M100 0 V460 M200 0 V460 M300 0 V460 M400 0 V460 M500 0 V460" />
              </g>
              <g stroke="#f58220" stroke-opacity="0.25" fill="none" stroke-width="1.5">
                <path d="M110 320 L210 210 L330 250 L430 140 L520 190" />
                <path d="M210 210 L250 120" />
                <path d="M330 250 L360 350" />
              </g>
              <circle cx="110" cy="320" r="42" fill="url(#glow)" />
              <circle cx="430" cy="140" r="46" fill="url(#glow)" />
              <g fill="#f58220">
                <circle cx="110" cy="320" r="6"><animate attributeName="opacity" values="1;0.4;1" dur="2s" repeatCount="indefinite" /></circle>
                <circle cx="210" cy="210" r="5" />
                <circle cx="330" cy="250" r="7"><animate attributeName="opacity" values="1;0.4;1" dur="2.4s" repeatCount="indefinite" /></circle>
                <circle cx="430" cy="140" r="6" />
                <circle cx="520" cy="190" r="5" />
                <circle cx="250" cy="120" r="4" />
                <circle cx="360" cy="350" r="4" />
              </g>
            </svg>
            <div class="absolute bottom-4 left-4 right-4 flex items-center gap-2 rounded-xl bg-white/10 backdrop-blur px-3 py-2 border border-white/10">
              <span class="w-2 h-2 rounded-full bg-accent animate-pulse" />
              <span class="text-xs text-white/80">{{ c.mapCaption }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
