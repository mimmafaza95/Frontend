<script setup>
import { ref, computed, onMounted } from "vue";
import axios from "axios";
import WikuIcon from "@/components/WikuIcon.vue";
import { useLandingStore } from "@/store/landing";

const landing = useLandingStore();
const c = computed(() => landing.section("gallery"));

const items = ref([]);
const loading = ref(true);
const lightbox = ref(null);

function openLightbox(item) {
  lightbox.value = item;
}

function closeLightbox() {
  lightbox.value = null;
}

onMounted(async () => {
  try {
    const res = await axios.get(`${import.meta.env.VITE_APP_BASE_URL}/public/landing/gallery`);
    if (res.data?.success) items.value = res.data.data || [];
  } catch {
    items.value = [];
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <section v-if="!loading && items.length" id="galeri" class="py-20 sm:py-24 bg-white">
    <div class="max-w-7xl mx-auto px-4 sm:px-6">
      <div v-reveal class="text-center max-w-2xl mx-auto mb-14">
        <span class="text-xs font-bold tracking-[0.3em] uppercase text-accent">Galeri</span>
        <h2 class="text-3xl sm:text-4xl font-extrabold text-navy mt-3">{{ c.title }}</h2>
        <p class="text-gray-500 mt-3">{{ c.subtitle }}</p>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          v-for="(item, i) in items"
          :key="item.id"
          v-reveal="{ delay: (i % 8) * 40 }"
          class="group relative aspect-[4/3] rounded-2xl overflow-hidden border border-gray-100 cursor-pointer bg-gray-50 p-0 border-none"
          @click="openLightbox(item)"
        >
          <img
            :src="item.imagePath"
            :alt="item.caption || 'Galeri MY BGRIDGE'"
            class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />
          <div class="absolute inset-0 bg-gradient-to-t from-navy-dark/80 via-navy-dark/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          <div class="absolute bottom-0 left-0 right-0 p-3 translate-y-2 group-hover:translate-y-0 opacity-0 group-hover:opacity-100 transition-all">
            <p class="text-xs font-semibold text-white leading-snug text-left">{{ item.caption }}</p>
          </div>
        </button>
      </div>
    </div>

    <!-- Lightbox -->
    <Teleport to="body">
      <div
        v-if="lightbox"
        class="fixed inset-0 z-[9995] flex items-center justify-center p-4 bg-navy-dark/90 backdrop-blur-sm"
        @click.self="closeLightbox"
      >
        <button
          class="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20 transition-colors cursor-pointer border-none"
          aria-label="Tutup"
          @click="closeLightbox"
        >
          <WikuIcon name="x" size="20" />
        </button>
        <figure class="max-w-3xl w-full">
          <img :src="lightbox.imagePath" :alt="lightbox.caption || ''" class="w-full max-h-[75vh] object-contain rounded-xl" />
          <figcaption v-if="lightbox.caption" class="text-center text-sm text-white/85 mt-4">
            {{ lightbox.caption }}
          </figcaption>
        </figure>
      </div>
    </Teleport>
  </section>
</template>
