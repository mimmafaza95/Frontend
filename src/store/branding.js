import { defineStore } from "pinia";
import { ref, computed } from "vue";
import ApiService from "@/service/ApiService";
import { useAuthStore } from "@/store/auth";

const DEFAULT_NAME = "PT. Industri Quality Internasional";
const DEFAULT_SLOGAN = "BRIDGE";

export const useBrandingStore = defineStore("branding", () => {
  const auth = useAuthStore();

  const publicName = ref("");
  const publicLogo = ref("");
  const publicSlogan = ref("");
  const publicAddress = ref("");
  const publicWhatsapp = ref("");
  const loaded = ref(false);

  const name = computed(() => auth.user?.name || publicName.value || DEFAULT_NAME);
  const logo = computed(() => auth.user?.vendorLogo || publicLogo.value || "");
  const slogan = computed(() => auth.user?.slogan || publicSlogan.value || DEFAULT_SLOGAN);
  const address = computed(() => auth.user?.address || publicAddress.value || "");
  const whatsapp = computed(() => auth.user?.whatsappNo || publicWhatsapp.value || "");

  async function fetchPublic(force = false) {
    if (loaded.value && !force) return;
    try {
      const res = await ApiService.query("public/branding");
      if (res.data.success) {
        publicName.value = res.data.data?.name || "";
        publicLogo.value = res.data.data?.logo || "";
        publicSlogan.value = res.data.data?.slogan || "";
        publicAddress.value = res.data.data?.address || "";
        publicWhatsapp.value = res.data.data?.whatsappNo || "";
      }
    } catch {
      // diamkan, pakai fallback
    } finally {
      loaded.value = true;
    }
  }

  function setFavicon(url) {
    if (!url) return;
    let link = document.querySelector("link[rel='icon']");
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    link.href = url;
  }

  function applyHead() {
    if (name.value) document.title = `${name.value} - ISP Dashboard`;
    setFavicon(logo.value);
  }

  async function init() {
    await fetchPublic();
    applyHead();
  }

  return { publicName, publicLogo, publicSlogan, publicAddress, publicWhatsapp, loaded, name, logo, slogan, address, whatsapp, fetchPublic, setFavicon, applyHead, init };
});
