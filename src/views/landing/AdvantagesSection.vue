<script setup>
const advantages = [
  { no: "01", title: "Internet Cepat", desc: "Nikmati koneksi internet dengan kecepatan yang dirancang untuk kebutuhan digital sehari-hari." },
  { no: "02", title: "Koneksi Stabil", desc: "Koneksi yang stabil untuk streaming, bekerja, belajar, bermain game, dan aktivitas online." },
  { no: "03", title: "Teknologi Modern", desc: "Menggunakan teknologi jaringan modern untuk memberikan pengalaman internet yang lebih baik." },
  { no: "04", title: "Customer Support", desc: "Tim support siap membantu ketika pelanggan membutuhkan bantuan." },
  { no: "05", title: "Cocok untuk Rumah & Bisnis", desc: "Solusi internet untuk kebutuhan personal, keluarga, UMKM, hingga perusahaan." },
  { no: "06", title: "Jaringan Terus Berkembang", desc: "Infrastruktur jaringan terus dikembangkan untuk menjangkau lebih banyak pelanggan." },
];
</script>

<template>
  <section id="keunggulan" class="py-20 sm:py-24 bg-gradient-to-br from-navy-dark via-navy to-navy-light">
    <div class="max-w-7xl mx-auto px-4 sm:px-6">
      <div v-reveal class="text-center max-w-2xl mx-auto mb-14">
        <span class="text-xs font-bold tracking-[0.3em] uppercase text-accent">Keunggulan</span>
        <h2 class="text-3xl sm:text-4xl font-extrabold text-white mt-2">Kenapa Memilih MY BGRIDGE?</h2>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
        <div v-for="(a, i) in advantages" :key="a.no" v-reveal="{ delay: (i % 3) * 80 }" class="relative">
          <div class="flex items-start gap-4">
            <span class="text-2xl font-black text-accent/80 tabular-nums">{{ a.no }}</span>
            <div>
              <h3 class="text-lg font-bold text-white mb-1.5">{{ a.title }}</h3>
              <p class="text-sm text-white/60 leading-relaxed">{{ a.desc }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
