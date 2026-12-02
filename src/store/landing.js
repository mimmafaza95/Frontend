import { defineStore } from "pinia";
import { ref } from "vue";
import axios from "axios";

// Konten default — dipakai saat admin belum mengubah / API belum dimuat.
// Struktur field mengikuti kebutuhan tiap section di views/landing/*.
export const LANDING_DEFAULTS = {
  hero: {
    title1: "Internet [Cepat] untuk",
    title2: "Terus Terhubung",
    subtitle: "Solusi internet cepat, stabil, dan terpercaya untuk rumah, bisnis, dan kebutuhan digital Anda.",
    ctaPrimary: "Berlangganan Sekarang",
    ctaSecondary: "Jelajahi Paket",
  },
  trust: {
    title: "Lebih dari Sekadar Internet",
    subtitle: "Kami menghadirkan pengalaman internet yang mengutamakan kestabilan dan kenyamanan Anda.",
    values: [
      { title: "Koneksi Stabil", desc: "Koneksi yang stabil untuk aktivitas online sehari-hari." },
      { title: "Kecepatan Tinggi", desc: "Dirancang untuk kebutuhan digital yang terus berkembang." },
      { title: "Support Responsif", desc: "Tim support siap membantu ketika Anda membutuhkan." },
      { title: "Jaringan Terpercaya", desc: "Infrastruktur jaringan yang terus dijaga keandalannya." },
    ],
  },
  package: {
    eyebrow: "Paket Internet",
    title: "Pilih Paket Internet Sesuai Kebutuhan Anda",
    subtitle: "Berbagai pilihan paket untuk rumah, keluarga, hingga bisnis.",
    badgePopuler: "PALING POPULER",
    ctaCard: "Pilih Paket",
    empty: "Paket akan segera hadir. Silakan hubungi kami untuk info lebih lanjut.",
  },
  advantages: {
    eyebrow: "Keunggulan",
    title: "Kenapa Memilih MY BGRIDGE?",
    items: [
      { title: "Internet Cepat", desc: "Nikmati koneksi internet dengan kecepatan yang dirancang untuk kebutuhan digital sehari-hari." },
      { title: "Koneksi Stabil", desc: "Koneksi yang stabil untuk streaming, bekerja, belajar, bermain game, dan aktivitas online." },
      { title: "Teknologi Modern", desc: "Menggunakan teknologi jaringan modern untuk memberikan pengalaman internet yang lebih baik." },
      { title: "Customer Support", desc: "Tim support siap membantu ketika pelanggan membutuhkan bantuan." },
      { title: "Cocok untuk Rumah & Bisnis", desc: "Solusi internet untuk kebutuhan personal, keluarga, UMKM, hingga perusahaan." },
      { title: "Jaringan Terus Berkembang", desc: "Infrastruktur jaringan terus dikembangkan untuk menjangkau lebih banyak pelanggan." },
    ],
  },
  audience: {
    title: "Untuk Rumah. Untuk Bisnis. Untuk Semua.",
    subtitle: "Koneksi internet untuk setiap kebutuhan dan setiap kalangan.",
    categories: [
      { key: "HOME", label: "Untuk Keluarga", items: ["Streaming", "Social media", "Online learning", "Work from home", "Gaming"] },
      { key: "BUSINESS", label: "Untuk Bisnis", items: ["Video conference", "Cloud applications", "CCTV", "POS", "Business operations"] },
      { key: "COMMUNITY", label: "Untuk Komunitas", items: ["Sekolah", "Komunitas", "UMKM", "Area publik"] },
    ],
  },
  coverage: {
    eyebrow: "Cek Ketersediaan Jaringan",
    title: "Apakah MY BGRIDGE Sudah Tersedia di Area Anda?",
    subtitle: "Isi data berikut dan tim kami akan membantu mengecek ketersediaan jaringan di lokasi Anda.",
    cta: "Cek Coverage",
    successTitle: "Terima kasih",
    successMessage: "Permintaan cek coverage Anda telah diterima. Tim kami akan menghubungi Anda.",
    mapCaption: "Titik jaringan MY BGRIDGE",
  },
  speed: {
    title: "Dibangun untuk Koneksi yang Lebih Baik",
    subtitle: "Teknologi jaringan MY BGRIDGE menghubungkan Anda dari sumber hingga ke rumah dan bisnis.",
    stats: [
      { value: "99%", label: "Network Reliability" },
      { value: "24/7", label: "Connection" },
      { value: "High Speed", label: "Network" },
    ],
  },
  testimonial: {
    title: "Apa Kata Pelanggan Kami?",
    subtitle: "Pengalaman pelanggan yang menggunakan layanan MY BGRIDGE.",
    items: [
      { quote: "Internet stabil dan sangat membantu kebutuhan kerja dari rumah.", name: "Andi", role: "Pelanggan MY BGRIDGE" },
      { quote: "Koneksinya lancar untuk streaming dan belajar anak di rumah.", name: "Sari", role: "Pelanggan MY BGRIDGE" },
      { quote: "Cocok untuk kebutuhan operasional usaha kecil kami sehari-hari.", name: "Budi", role: "Pelanggan MY BGRIDGE" },
    ],
  },
  gallery: {
    title: "Galeri Jaringan Kami",
    subtitle: "Momen dan dokumentasi layanan MY BGRIDGE di lapangan.",
  },
  faq: {
    title: "Pertanyaan yang Sering Ditanyakan",
    subtitle: "Temukan jawaban untuk pertanyaan umum seputar layanan MY BGRIDGE.",
    items: [
      { q: "Bagaimana cara berlangganan MY BGRIDGE?", a: "Isi formulir pada bagian Cek Coverage atau hubungi tim kami. Tim BGRIDGE akan membantu proses selanjutnya." },
      { q: "Apakah MY BGRIDGE tersedia di daerah saya?", a: "Silakan gunakan formulir Cek Coverage. Tim kami akan mengonfirmasi ketersediaan jaringan di lokasi Anda." },
      { q: "Bagaimana proses pemasangan?", a: "Setelah pendaftaran dan pengecekan lokasi, tim teknis akan menjadwalkan proses pemasangan." },
      { q: "Berapa lama proses instalasi?", a: "Estimasi waktu instalasi akan diinformasikan oleh tim kami setelah lokasi Anda diverifikasi." },
      { q: "Apakah tersedia layanan untuk bisnis?", a: "Ya. MY BGRIDGE menyediakan solusi internet untuk rumah, UMKM, kantor, hingga bisnis." },
      { q: "Bagaimana cara menghubungi customer support?", a: "Anda dapat menghubungi tim support melalui WhatsApp atau kontak yang tertera di halaman ini." },
      { q: "Bagaimana pembayaran tagihan internet?", a: "Detail metode dan jadwal pembayaran akan diinformasikan oleh tim BGRIDGE." },
      { q: "Apa yang harus dilakukan jika koneksi mengalami gangguan?", a: "Silakan hubungi customer support kami agar tim teknis dapat membantu penanganan gangguan." },
    ],
  },
  cta: {
    title: "Siap Terhubung dengan BGRIDGE?",
    subtitle: "Temukan koneksi internet yang sesuai dengan kebutuhan Anda.",
    ctaPrimary: "Mulai Berlangganan",
    ctaSecondary: "Hubungi Kami",
  },
};

export const useLandingStore = defineStore("landing", () => {
  const content = ref({});
  const loaded = ref(false);
  const loading = ref(false);

  async function fetchPublic() {
    if (loaded.value || loading.value) return;
    loading.value = true;
    try {
      const res = await axios.get(`${import.meta.env.VITE_APP_BASE_URL}/public/landing/content`);
      if (res.data?.success) content.value = res.data.data || {};
    } catch {
      content.value = {};
    } finally {
      loaded.value = true;
      loading.value = false;
    }
  }

  // Kembalikan konten section = default digabung dengan hasil edit admin (shallow merge per section)
  function section(key) {
    const def = LANDING_DEFAULTS[key] || {};
    const custom = content.value[key] || {};
    return { ...def, ...custom };
  }

  return { content, loaded, loading, fetchPublic, section };
});
