<script setup>
import { ref, onMounted, computed } from "vue";
import axios from "axios";
import WikuIcon from "@/components/WikuIcon.vue";
import { scrollToId } from "./brand";
import { useLandingStore } from "@/store/landing";

const landing = useLandingStore();
const c = computed(() => landing.section("package"));

const packages = ref([]);
const loading = ref(true);

function formatPrice(p) {
  const n = Number(p || 0);
  return "Rp " + n.toLocaleString("id-ID");
}

function periodSuffix(type) {
  const t = (type || "monthly").toLowerCase();
  if (t === "voucher" || t === "daily" || t === "harian") return "/ hari";
  if (t === "weekly" || t === "mingguan") return "/ minggu";
  if (t === "yearly" || t === "tahunan") return "/ tahun";
  return "/ bulan";
}

function pkgIcon(pkg) {
  if (pkg.packageType === "hotspot") return pkg.type === "voucher" ? "ticket" : "wifi";
  if (pkg.packageType === "static") return "globe";
  return "router";
}

function defaultFeatures(pkg) {
  const out = [];
  if (pkg.speed) out.push(`Kecepatan ${pkg.speed}`);
  out.push("Unlimited kuota");
  return out;
}

onMounted(async () => {
  try {
    const res = await axios.get(`${import.meta.env.VITE_APP_BASE_URL}/public/packages`);
    if (res.data?.success) {
      packages.value = (res.data.data || []).map((p) => {
        let features = p.features || [];
        if (typeof features === "string") {
          try { features = JSON.parse(features); } catch { features = []; }
        }
        if (!Array.isArray(features) || !features.length) features = defaultFeatures(p);
        return {
          id: p.id,
          name: p.name,
          speed: p.speed || "",
          description: p.description || "",
          price: formatPrice(p.price),
          period: periodSuffix(p.type),
          features,
          popular: !!p.isPopular,
        };
      });
    }
  } catch {
    packages.value = [];
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <section id="paket" class="py-20 sm:py-24 bg-gray-50">
    <div class="max-w-7xl mx-auto px-4 sm:px-6">
      <div v-reveal class="text-center max-w-2xl mx-auto mb-14">
        <span class="text-xs font-bold tracking-[0.3em] uppercase text-accent">{{ c.eyebrow }}</span>
        <h2 class="text-3xl sm:text-4xl font-extrabold text-navy mt-2 mb-3">{{ c.title }}</h2>
        <p class="text-gray-500">{{ c.subtitle }}</p>
      </div>

      <div v-if="loading" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div v-for="n in 4" :key="n" class="bg-white rounded-2xl border-2 border-gray-100 p-6 animate-pulse">
          <div class="w-11 h-11 rounded-xl bg-gray-200 mb-4" />
          <div class="h-5 bg-gray-200 rounded w-3/4 mb-2" />
          <div class="h-4 bg-gray-200 rounded w-1/3 mb-4" />
          <div class="space-y-2">
            <div v-for="f in 4" :key="f" class="h-3 bg-gray-200 rounded" />
          </div>
        </div>
      </div>

      <div v-else-if="!packages.length" class="text-center text-gray-400 text-sm py-10">
        {{ c.empty }}
      </div>

      <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div
          v-for="(pkg, i) in packages"
          :key="pkg.id || pkg.name"
          v-reveal="{ delay: i * 80 }"
          class="relative flex flex-col bg-white rounded-2xl border-2 p-6 transition-all hover:-translate-y-1"
          :class="pkg.popular ? 'border-accent shadow-xl shadow-accent/15' : 'border-gray-100 hover:border-navy/20 hover:shadow-lg'"
        >
          <div
            v-if="pkg.popular"
            class="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-accent text-white text-[10px] font-bold px-4 py-1 rounded-full whitespace-nowrap shadow-lg shadow-accent/40"
          >
            {{ c.badgePopuler }}
          </div>

          <div class="w-11 h-11 rounded-xl bg-navy flex items-center justify-center mb-4">
            <WikuIcon :name="pkgIcon(pkg)" size="20" color="white" />
          </div>

          <h3 class="text-lg font-extrabold text-navy">{{ pkg.name }}</h3>
          <p v-if="pkg.speed" class="text-xs text-gray-400 mt-0.5">{{ pkg.speed }}</p>
          <p v-if="pkg.description" class="text-xs text-gray-500 mt-1 leading-relaxed">{{ pkg.description }}</p>

          <div class="mt-4 flex items-baseline gap-1">
            <span class="text-2xl font-black text-navy">{{ pkg.price }}</span>
            <span class="text-xs text-gray-400">{{ pkg.period }}</span>
          </div>

          <ul class="mt-6 space-y-3 flex-1">
            <li v-for="f in pkg.features" :key="f" class="flex items-start gap-2.5 text-sm text-gray-600">
              <WikuIcon name="check" size="15" class="text-accent flex-shrink-0 mt-0.5" />
              <span>{{ f }}</span>
            </li>
          </ul>

          <button
            class="w-full mt-7 py-3 text-sm font-bold rounded-xl transition-all cursor-pointer border-none"
            :class="pkg.popular ? 'bg-accent text-white hover:bg-accent-hover shadow-lg shadow-accent/30' : 'bg-navy text-white hover:bg-navy-light'"
            @click="scrollToId('coverage')"
          >
            {{ c.ctaCard }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
