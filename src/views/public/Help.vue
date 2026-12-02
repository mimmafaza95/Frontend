<script setup>
import { ref, computed, onBeforeUnmount } from "vue";
import { useRoute } from "vue-router";
import ApiService from "@/service/ApiService";
import WikuIcon from "@/components/WikuIcon.vue";

const route = useRoute();
const vendorCode = computed(() => route.params.vendorCode);

const faqs = [
  { q: "Bagaimana cara cek tagihan internet saya?", a: "Anda dapat mengecek tagihan melalui halaman pembayaran pelanggan atau menghubungi customer service kami melalui tombol Chat di bawah." },
  { q: "Internet saya lambat, apa yang harus dilakukan?", a: "Silakan restart modem/router Anda. Jika masih lambat, hubungi CS kami melalui chat dan tim teknisi akan membantu." },
  { q: "Bagaimana cara melaporkan gangguan?", a: "Klik tombol 'Chat CS', masukkan nomor WhatsApp Anda yang terdaftar, lalu tuliskan keluhan Anda. Keluhan akan langsung diteruskan ke tim kami." },
  { q: "Kapan customer service tersedia?", a: "Tim kami beroperasi setiap hari. Pesan yang masuk di luar jam operasional akan dijawab pada jam kerja berikutnya." },
];

const openFaq = ref(null);
const showChat = ref(false);
const started = ref(false);
const taskId = ref(null);
const wa = ref("");
const draft = ref("");
const messages = ref([]);
const loading = ref(false);
const error = ref("");
const pollTimer = ref(null);
const messagesBox = ref(null);

function toggleFaq(i) {
  openFaq.value = openFaq.value === i ? null : i;
}

async function start() {
  error.value = "";
  const phone = wa.value.trim();
  const text = draft.value.trim();
  if (!phone || !text) {
    error.value = "Isi nomor WhatsApp dan pesan terlebih dahulu";
    return;
  }
  loading.value = true;
  try {
    const res = await ApiService.post("help/start", {
      vendorCode: vendorCode.value,
      whatsappNo: phone,
      message: text,
    });
    if (res.data?.success) {
      taskId.value = res.data.data.taskId;
      started.value = true;
      draft.value = "";
      await loadMessages();
      startPoll();
    } else {
      error.value = res.data?.message || "Gagal memulai chat";
    }
  } catch (e) {
    error.value = e.response?.data?.message || "Gagal menghubungi server";
  } finally {
    loading.value = false;
  }
}

async function send() {
  const text = draft.value.trim();
  if (!text || !taskId.value) return;
  try {
    const res = await ApiService.post("help/send", {
      taskId: taskId.value,
      whatsappNo: wa.value.trim(),
      message: text,
    });
    if (res.data?.success) {
      draft.value = "";
      await loadMessages();
    } else {
      error.value = res.data?.message || "Gagal mengirim";
    }
  } catch (e) {
    error.value = e.response?.data?.message || "Gagal mengirim";
  }
}

async function loadMessages() {
  if (!taskId.value) return;
  try {
    const res = await ApiService.query(`help/messages/${taskId.value}`, {
      params: { whatsappNo: wa.value.trim() },
    });
    if (res.data?.success) {
      messages.value = res.data.data?.rows || [];
      scrollBottom();
    }
  } catch (e) {
    /* ignore */
  }
}

function startPoll() {
  stopPoll();
  pollTimer.value = setInterval(loadMessages, 5000);
}
function stopPoll() {
  if (pollTimer.value) {
    clearInterval(pollTimer.value);
    pollTimer.value = null;
  }
}

function scrollBottom() {
  setTimeout(() => {
    if (messagesBox.value) messagesBox.value.scrollTop = messagesBox.value.scrollHeight;
  }, 50);
}

function isMine(m) {
  return m.user?.role === "member";
}

onBeforeUnmount(stopPoll);
</script>

<template>
  <div class="min-h-screen bg-gray-50 dark:bg-[#0f0f0f] text-gray-800 dark:text-zinc-200">
    <header class="bg-primary text-white px-4 py-5">
      <div class="max-w-3xl mx-auto">
        <h1 class="text-xl font-bold">Pusat Bantuan</h1>
        <p class="text-sm text-white/80 mt-1">Temukan jawaban atau hubungi tim kami</p>
      </div>
    </header>

    <main class="max-w-3xl mx-auto px-4 py-6 space-y-6">
      <!-- FAQ -->
      <div class="space-y-2">
        <div v-for="(f, i) in faqs" :key="i" class="bg-white dark:bg-[#181818] rounded-xl border border-gray-200 dark:border-[#2a2a2a] overflow-hidden">
          <button @click="toggleFaq(i)" class="w-full flex items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer">
            <span class="text-sm font-medium">{{ f.q }}</span>
            <WikuIcon :name="openFaq === i ? 'chevron-up' : 'chevron-down'" size="16" class="text-gray-400" />
          </button>
          <div v-if="openFaq === i" class="px-4 pb-4 text-sm text-gray-600 dark:text-zinc-400">{{ f.a }}</div>
        </div>
      </div>

      <!-- Chat CTA -->
      <div class="text-center">
        <button @click="showChat = !showChat" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary-hover">
          <WikuIcon name="message-circle" size="18" /> Chat Customer Service
        </button>
      </div>

      <!-- Chat panel -->
      <div v-if="showChat" class="bg-white dark:bg-[#181818] rounded-xl border border-gray-200 dark:border-[#2a2a2a] overflow-hidden shadow-lg">
        <div class="flex items-center gap-2 px-4 py-3 border-b border-gray-100 dark:border-[#2a2a2a]">
          <span class="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold">CS</span>
          <div>
            <p class="text-sm font-semibold">Customer Service</p>
            <p class="text-[10px] text-gray-400">Kami siap membantu</p>
          </div>
        </div>

        <!-- Pre-chat form -->
        <div v-if="!started" class="p-4 space-y-3">
          <div>
            <label class="block text-[11px] text-gray-500 mb-1">Nomor WhatsApp (terdaftar)</label>
            <input v-model="wa" placeholder="08xxxxxxxxxx" class="w-full border border-gray-200 dark:border-[#2a2a2a] rounded-lg px-3 py-2 text-sm bg-white dark:bg-[#111] outline-none focus:border-primary" />
          </div>
          <div>
            <label class="block text-[11px] text-gray-500 mb-1">Pesan</label>
            <textarea v-model="draft" rows="3" placeholder="Tuliskan keluhan Anda..." class="w-full border border-gray-200 dark:border-[#2a2a2a] rounded-lg px-3 py-2 text-sm bg-white dark:bg-[#111] outline-none focus:border-primary resize-none" />
          </div>
          <p v-if="error" class="text-xs text-red-500">{{ error }}</p>
          <button @click="start" :disabled="loading" class="w-full px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary-hover disabled:opacity-50">
            {{ loading ? "Menghubungkan..." : "Mulai Chat" }}
          </button>
        </div>

        <!-- Thread -->
        <template v-else>
          <div ref="messagesBox" class="h-72 overflow-y-auto px-3 py-3 space-y-2 bg-gray-50 dark:bg-[#111]">
            <div v-if="!messages.length" class="text-center text-xs text-gray-400 py-8">Menunggu balasan...</div>
            <div v-for="m in messages" :key="m.id" class="flex" :class="isMine(m) ? 'justify-end' : 'justify-start'">
              <div class="max-w-[80%] px-3 py-2 rounded-xl text-xs shadow-sm" :class="isMine(m) ? 'bg-primary text-white' : 'bg-white dark:bg-[#1e1e1e] text-gray-700 dark:text-zinc-200 border border-gray-100 dark:border-[#2a2a2a]'">
                <p class="break-words whitespace-pre-wrap" v-html="m.message" />
                <p class="text-[9px] mt-1 opacity-70 text-right">{{ new Date(m.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) }}</p>
              </div>
            </div>
          </div>
          <div class="p-3 border-t border-gray-100 dark:border-[#2a2a2a] flex items-center gap-2">
            <input v-model="draft" placeholder="Tulis pesan..." @keyup.enter="send" class="flex-1 border border-gray-200 dark:border-[#2a2a2a] rounded-lg px-3 py-2 text-sm bg-white dark:bg-[#111] outline-none focus:border-primary" />
            <button @click="send" class="p-2 rounded-lg bg-primary text-white hover:bg-primary-hover"><WikuIcon name="send" size="16" /></button>
          </div>
        </template>
      </div>
    </main>
  </div>
</template>
