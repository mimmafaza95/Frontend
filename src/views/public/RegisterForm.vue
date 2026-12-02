<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from "vue";
import { useRoute, useRouter } from "vue-router";
import ApiService from "@/service/ApiService";
import WikuIcon from "@/components/WikuIcon.vue";
import { useToastStore } from "@/stores/toast";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const route = useRoute();
const router = useRouter();
const toast = useToastStore();
const isMitra = computed(() => route.query.scope === "mitra");

const loading = ref(true);
const submitting = ref(false);
const notFound = ref(false);
const success = ref(false);

const sateliteMap = ref(false);
const showLabel = ref(true);
const MapLocation = ref(null);
const markerData = ref(null);
const isDragging = ref(false);
const errorMessage = ref("");

const salesOptions = ref([]);
const allPackages = ref([]);
const allRegions = ref([]);

const companyData = ref({ vendorCode: "", companyName: "", companyLogo: "", bannerImage: "", enabled: false, fields: {}, settings: {} });

const formData = ref({
  name: "", whatsappNo: "", email: "", address: "",
  vendorPackage: null, vendorRegion: null, notes: "",
  registeredDate: "", installationDate: "", nik: "",
  customerType: "personal", salesId: null, password: "", username: "",
  installationFee: "", housePhoto: null, documents: [], latitude: "", longitude: "",
});

const validate = ref({ name: "", whatsappNo: "", email: "", address: "", vendorPackage: "", nik: "", password: "" });
const previewHousePhoto = ref({ file: null, image: null, fileName: null, fileSize: null });
const documentList = ref([]);
const validateImage = ref("");

const tileData = computed(() =>
  sateliteMap.value
    ? (showLabel.value ? "https://{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}" : "https://{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}")
    : "https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}"
);

function formatBytes(bytes) {
  if (!bytes) return "";
  const u = ["B", "KB", "MB", "GB"];
  let i = 0, v = bytes;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return v.toFixed(1) + " " + u[i];
}
function formatPrice(price) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(price || 0);
}
const isFieldEnabled = (k) => companyData.value.fields?.[k]?.enabled;
const isFieldRequired = (k) => companyData.value.fields?.[k]?.required;
const getFieldLabel = (k) => companyData.value.fields?.[k]?.label || k;

async function fetchCompanyConfig() {
  loading.value = true;
  try {
    const res = await ApiService.get("public/register/config", route.params.vendorCode);
    if (res.data?.success) {
      const data = res.data.data;
      if (!data.enabled) { notFound.value = true; return; }
      companyData.value = {
        vendorCode: data.vendorCode, companyName: data.companyName, companyLogo: data.companyLogo,
        bannerImage: data.companyBanner, enabled: data.enabled, fields: data.fields || {}, settings: data.settings || {},
      };
      if (data.fields?.vendorPackage?.enabled) await fetchPackages();
      if (data.fields?.vendorRegion?.enabled) await fetchRegions();
    } else {
      notFound.value = true;
    }
  } catch {
    notFound.value = true;
  } finally {
    loading.value = false;
  }
}

async function fetchPackages() {
  try {
    const params = {};
    if (route.query.memberType !== "static") params.packageType = route.query.memberType;
    const res = await ApiService.query(`public/register/packages/${route.params.vendorCode}`, { params });
    if (res.data?.success) allPackages.value = res.data.data.rows || [];
  } catch {}
}
async function fetchRegions() {
  try {
    const res = await ApiService.get("public/register/regions", route.params.vendorCode);
    if (res.data?.success) allRegions.value = res.data.data.rows || [];
  } catch {}
}
async function getSalesList() {
  try {
    const res = await ApiService.get("public/register/sales", route.params.vendorCode);
    if (res.data?.success) salesOptions.value = res.data.data.rows || [];
  } catch {}
}

function onHousePhotoChange(e) {
  const f = e.target.files?.[0];
  if (!f) return;
  validateHousePhoto(f);
}
function handleHousePhotoDrop(e) {
  isDragging.value = false;
  const f = e.dataTransfer.files?.[0];
  if (f) validateHousePhoto(f);
}
function validateHousePhoto(file) {
  errorMessage.value = "";
  if (!file.type.startsWith("image/")) { errorMessage.value = "File harus berupa gambar"; return; }
  if (file.size > 3 * 1024 * 1024) { errorMessage.value = "Ukuran file maksimal 3MB"; return; }
  previewHousePhoto.value.fileName = file.name;
  previewHousePhoto.value.fileSize = formatBytes(file.size);
  previewHousePhoto.value.file = file;
  formData.value.housePhoto = file;
  const r = new FileReader();
  r.onload = (e) => { previewHousePhoto.value.image = e.target.result; };
  r.readAsDataURL(file);
}
function removeHousePhoto() {
  previewHousePhoto.value = { file: null, image: null, fileName: null, fileSize: null };
  formData.value.housePhoto = null;
}
function onchangeDocument(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  validateImage.value = "";
  if (file.size > 3 * 1024 * 1024) { validateImage.value = "Ukuran file maksimal 3MB"; return; }
  const ext = file.name.split(".").pop().toLowerCase();
  let type = null;
  if (["jpg", "jpeg", "png"].includes(ext)) type = "image";
  else if (ext === "pdf") type = "pdf";
  else if (["xls", "xlsx"].includes(ext)) type = "excel";
  documentList.value.push({ file, image: URL.createObjectURL(file), previewDocumentType: type, fileName: file.name, fileSize: formatBytes(file.size) });
}
function removeDocumentList(i) { documentList.value.splice(i, 1); }

function destroyMap() {
  if (MapLocation.value) { MapLocation.value.remove(); MapLocation.value = null; markerData.value = null; }
}
function updateMarker(lat, lng) {
  if (!MapLocation.value) return;
  if (markerData.value) MapLocation.value.removeLayer(markerData.value);
  const icon = L.divIcon({ html: `<div class="isp-pin-reg"><div class="isp-pin-reg-head"><i class="bi bi-geo-alt-fill"></i></div></div>`, className: "", iconSize: [32, 32], iconAnchor: [16, 32] });
  markerData.value = L.marker([lat, lng], { icon }).addTo(MapLocation.value);
}
function setMapData() {
  destroyMap();
  const container = document.getElementById("mapRegister");
  if (!container) return;
  const lat = parseFloat(formData.value.latitude) || -6.2;
  const lng = parseFloat(formData.value.longitude) || 106.816666;
  MapLocation.value = L.map("mapRegister", { zoomControl: false, attributionControl: false, maxZoom: 22 }).setView([lat, lng], 16);
  L.tileLayer(tileData.value, { subdomains: ["mt0", "mt1", "mt2", "mt3"], maxZoom: 22 }).addTo(MapLocation.value);
  updateMarker(lat, lng);
  setTimeout(() => { if (MapLocation.value) MapLocation.value.invalidateSize(); }, 300);
  MapLocation.value.on("click", (e) => {
    formData.value.latitude = e.latlng.lat;
    formData.value.longitude = e.latlng.lng;
    updateMarker(e.latlng.lat, e.latlng.lng);
  });
}
function initLocation() {
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition((p) => {
    if (!formData.value.latitude) formData.value.latitude = p.coords.latitude;
    if (!formData.value.longitude) formData.value.longitude = p.coords.longitude;
  }, () => {});
}
function mapZoomIn() { if (MapLocation.value) MapLocation.value.zoomIn(); }
function mapZoomOut() { if (MapLocation.value) MapLocation.value.zoomOut(); }
function openMapSatelit() { sateliteMap.value = !sateliteMap.value; setTimeout(setMapData, 200); }
function openLabel() { showLabel.value = !showLabel.value; setMapData(); }
function goToLocation() {
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition((p) => {
    const lat = p.coords.latitude, lng = p.coords.longitude;
    formData.value.latitude = lat; formData.value.longitude = lng;
    if (MapLocation.value) { MapLocation.value.setView([lat, lng], 18); updateMarker(lat, lng); }
  });
}

async function submitForm() {
  validate.value = { name: "", whatsappNo: "", email: "", address: "", vendorPackage: "", nik: "", password: "" };
  let hasError = false;
  if (isFieldEnabled("name") && isFieldRequired("name") && !formData.value.name.trim()) { validate.value.name = "Nama wajib diisi"; hasError = true; }
  if (isFieldEnabled("whatsappNo") && isFieldRequired("whatsappNo") && !formData.value.whatsappNo.trim()) { validate.value.whatsappNo = "No. WhatsApp wajib diisi"; hasError = true; }
  if (isFieldEnabled("email") && isFieldRequired("email") && !formData.value.email.trim()) { validate.value.email = "Email wajib diisi"; hasError = true; }
  if (isFieldEnabled("address") && isFieldRequired("address") && !formData.value.address.trim()) { validate.value.address = "Alamat wajib diisi"; hasError = true; }
  if (!isMitra.value && isFieldEnabled("vendorPackage") && isFieldRequired("vendorPackage") && !formData.value.vendorPackage) { validate.value.vendorPackage = "Paket wajib dipilih"; hasError = true; }
  if (isFieldEnabled("nik") && isFieldRequired("nik") && !formData.value.nik.trim()) { validate.value.nik = "NIK wajib diisi"; hasError = true; }
  if (isMitra.value) {
    if (!formData.value.name.trim()) { validate.value.name = "Nama wajib diisi"; hasError = true; }
    if (!formData.value.whatsappNo.trim()) { validate.value.whatsappNo = "No. WhatsApp wajib diisi"; hasError = true; }
    if (!formData.value.email.trim()) { validate.value.email = "Email wajib diisi"; hasError = true; }
    if (!formData.value.password.trim()) { validate.value.password = "Password wajib diisi"; hasError = true; }
  } else if (isFieldEnabled("password") && isFieldRequired("password") && !formData.value.password.trim()) {
    validate.value.password = "Password wajib diisi"; hasError = true;
  }
  if (hasError) { toast.warn("Validasi Gagal", "Beberapa form wajib belum lengkap", 3000); return; }

  submitting.value = true;
  try {
    const payload = new FormData();
    payload.append("vendorCode", route.params.vendorCode);
    payload.append("scope", route.query.scope || "customer");
    payload.append("name", formData.value.name);
    payload.append("whatsappNo", formData.value.whatsappNo);
    payload.append("email", formData.value.email);
    payload.append("address", formData.value.address);
    if (formData.value.vendorPackage?.id) payload.append("vendorPackageId", formData.value.vendorPackage.id);
    if (formData.value.vendorRegion?.id) payload.append("vendorRegionId", formData.value.vendorRegion.id);
    payload.append("notes", formData.value.notes || "");
    payload.append("installationDate", formData.value.installationDate || "");
    payload.append("registeredDate", formData.value.registeredDate || "");
    payload.append("memberType", route.query.memberType || "ppoe");
    payload.append("useRadius", companyData.value.settings?.useRadius || false);
    if (formData.value.nik) payload.append("nik", formData.value.nik);
    if (formData.value.customerType) payload.append("customerType", formData.value.customerType);
    if (formData.value.salesId) payload.append("salesId", formData.value.salesId);
    if (formData.value.password) payload.append("accountPassword", formData.value.password);
    if (formData.value.username) payload.append("username", formData.value.username);
    if (formData.value.installationFee) payload.append("installationFee", formData.value.installationFee);
    if (formData.value.latitude) payload.append("latitude", formData.value.latitude);
    if (formData.value.longitude) payload.append("longitude", formData.value.longitude);
    if (formData.value.housePhoto) payload.append("housePhoto", formData.value.housePhoto);
    documentList.value.forEach((doc, i) => payload.append(`documents[${i}]`, doc.file));

    const res = await ApiService.post("public/register/submit", payload, { headers: { "Content-Type": "multipart/form-data" } });
    if (res.data?.success) {
      success.value = true;
      toast.success("Berhasil", "Pendaftaran berhasil dikirim", 5000);
    } else if (res.data?.error) {
      res.data.error.forEach((item) => {
        if (validate.value[item.path] !== undefined) validate.value[item.path] = item.message;
      });
      toast.error("Gagal", res.data?.message || "Validasi gagal", 5000);
    }
  } catch (e) {
    toast.error("Gagal", e.response?.data?.message || "Terjadi kesalahan", 5000);
  } finally {
    submitting.value = false;
  }
}

onMounted(async () => {
  fetchCompanyConfig();
  getSalesList();
  initLocation();
  await nextTick();
  if (isFieldEnabled("coordinates")) setTimeout(setMapData, 500);
});
onUnmounted(destroyMap);
</script>

<template>
  <div class="min-h-screen bg-gray-50 py-8 px-4">
    <!-- Loading -->
    <div v-if="loading" class="max-w-lg mx-auto bg-white rounded-xl border border-gray-200 p-5 space-y-4">
      <div class="h-16 bg-gray-100 rounded animate-pulse" />
      <div class="h-4 w-3/5 bg-gray-100 rounded animate-pulse" />
      <div class="h-9 bg-gray-100 rounded animate-pulse" />
      <div class="h-9 bg-gray-100 rounded animate-pulse" />
      <div class="h-20 bg-gray-100 rounded animate-pulse" />
    </div>

    <!-- Not found -->
    <div v-else-if="notFound" class="max-w-lg mx-auto bg-white rounded-xl border border-gray-200 p-8 text-center">
      <WikuIcon name="alert-triangle" size="40" class="text-gray-300 mx-auto mb-4" />
      <div class="text-lg font-semibold text-gray-700">Form Tidak Tersedia</div>
      <p class="text-sm text-gray-500 mt-2">Maaf, form pendaftaran untuk perusahaan ini tidak tersedia atau sedang dinonaktifkan.</p>
      <button @click="router.push('/')" class="mt-4 px-4 py-2 text-sm font-medium text-white bg-primary rounded-lg cursor-pointer border-0">Kembali ke Home</button>
    </div>

    <!-- Success -->
    <div v-else-if="success" class="max-w-lg mx-auto bg-white rounded-xl border border-gray-200 p-8 text-center">
      <div class="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
        <WikuIcon name="check" size="36" class="text-green-500" />
      </div>
      <div class="text-lg font-semibold text-gray-700">Pendaftaran Berhasil Diajukan!</div>
      <p class="text-sm text-gray-500 mt-2 mb-4">Hai <strong>{{ formData.name }}</strong>, terima kasih telah mendaftar.</p>
      <div class="bg-gray-50 p-4 rounded-lg text-left mb-4">
        <p class="text-sm text-gray-600 font-semibold">Detail Pendaftaran:</p>
        <ul class="text-sm text-gray-600 mt-2 space-y-1">
          <li>Nama: {{ formData.name }}</li>
          <li>Paket: {{ formData.vendorPackage?.name || '-' }}</li>
          <li>Status: <span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 text-[11px] font-semibold">Menunggu Proses Instalasi</span></li>
        </ul>
      </div>
      <p class="text-sm text-gray-500">Tim kami akan segera memproses pendaftaran Anda dan menghubungi via WhatsApp.</p>
      <button @click="router.push('/')" class="mt-4 px-4 py-2 text-sm font-medium text-white bg-primary rounded-lg cursor-pointer border-0">Kembali ke Home</button>
    </div>

    <!-- Form -->
    <div v-else class="max-w-lg mx-auto">
      <div class="text-center mb-6">
        <img v-if="companyData.settings.showCompanyLogo && companyData.companyLogo" :src="companyData.companyLogo" alt="Logo" class="h-16 mx-auto mb-3" />
        <div class="text-2xl font-bold text-gray-800">{{ companyData.companyName }}</div>
        <p class="text-gray-500">Pendaftaran Layanan Internet</p>
      </div>

      <div class="bg-white rounded-xl border border-gray-200 p-5">
        <form @submit.prevent="submitForm" class="space-y-3">
          <!-- Nama -->
          <div v-if="isFieldEnabled('name')">
            <label class="block text-sm font-medium text-gray-700 mb-1">{{ getFieldLabel('name') }} <span v-if="isFieldRequired('name')" class="text-red-500">*</span></label>
            <input v-model="formData.name" :placeholder="getFieldLabel('name')" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-primary" />
            <p v-if="validate.name" class="text-xs text-red-500 mt-0.5">{{ validate.name }}</p>
          </div>

          <!-- WhatsApp -->
          <div v-if="isFieldEnabled('whatsappNo')">
            <label class="block text-sm font-medium text-gray-700 mb-1">{{ getFieldLabel('whatsappNo') }} <span v-if="isFieldRequired('whatsappNo')" class="text-red-500">*</span></label>
            <input v-model="formData.whatsappNo" placeholder="08xxxxxxxxxx" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-primary" />
            <p v-if="validate.whatsappNo" class="text-xs text-red-500 mt-0.5">{{ validate.whatsappNo }}</p>
          </div>

          <!-- Email -->
          <div v-if="isFieldEnabled('email')">
            <label class="block text-sm font-medium text-gray-700 mb-1">{{ getFieldLabel('email') }} <span v-if="isFieldRequired('email')" class="text-red-500">*</span></label>
            <input v-model="formData.email" type="email" placeholder="email@example.com" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-primary" />
            <p v-if="validate.email" class="text-xs text-red-500 mt-0.5">{{ validate.email }}</p>
          </div>

          <!-- Alamat -->
          <div v-if="isFieldEnabled('address')">
            <label class="block text-sm font-medium text-gray-700 mb-1">{{ getFieldLabel('address') }} <span v-if="isFieldRequired('address')" class="text-red-500">*</span></label>
            <textarea v-model="formData.address" rows="3" :placeholder="getFieldLabel('address')" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-primary" />
            <p v-if="validate.address" class="text-xs text-red-500 mt-0.5">{{ validate.address }}</p>
          </div>

          <!-- Paket -->
          <div v-if="!isMitra && isFieldEnabled('vendorPackage')">
            <label class="block text-sm font-medium text-gray-700 mb-1">{{ getFieldLabel('vendorPackage') }} <span v-if="isFieldRequired('vendorPackage')" class="text-red-500">*</span></label>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div v-for="pkg in allPackages" :key="pkg.id" @click="formData.vendorPackage = pkg"
                class="p-3 rounded-lg border-2 cursor-pointer transition-all"
                :class="formData.vendorPackage?.id === pkg.id ? 'border-indigo-500 bg-indigo-50' : 'border-gray-200 hover:border-gray-300'">
                <div class="font-medium text-gray-800">{{ pkg.name }}</div>
                <div class="text-sm text-indigo-600 font-semibold">{{ formatPrice(pkg.price) }}</div>
                <div class="text-xs text-gray-500">/bulan</div>
              </div>
            </div>
            <p v-if="validate.vendorPackage" class="text-xs text-red-500 mt-0.5">{{ validate.vendorPackage }}</p>
          </div>

          <!-- Wilayah -->
          <div v-if="!isMitra && isFieldEnabled('vendorRegion')">
            <label class="block text-sm font-medium text-gray-700 mb-1">{{ getFieldLabel('vendorRegion') }} <span v-if="isFieldRequired('vendorRegion')" class="text-red-500">*</span></label>
            <WSelect v-model="formData.vendorRegion" :options="allRegions" :option-label="(r) => r.name" :option-value="(r) => r" :placeholder="'Pilih ' + getFieldLabel('vendorRegion')" class="w-full" />
          </div>

          <!-- Dates -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div v-if="isFieldEnabled('registeredDate')">
              <label class="block text-sm font-medium text-gray-700 mb-1">{{ getFieldLabel('registeredDate') }}</label>
              <input v-model="formData.registeredDate" type="date" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-primary" />
            </div>
            <div v-if="isFieldEnabled('installationDate')">
              <label class="block text-sm font-medium text-gray-700 mb-1">{{ getFieldLabel('installationDate') }}</label>
              <input v-model="formData.installationDate" type="date" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-primary" />
            </div>
          </div>

          <!-- Catatan -->
          <div v-if="isFieldEnabled('notes')">
            <label class="block text-sm font-medium text-gray-700 mb-1">{{ getFieldLabel('notes') }}</label>
            <textarea v-model="formData.notes" rows="3" :placeholder="'Tulis ' + getFieldLabel('notes')" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-primary" />
          </div>

          <!-- NIK -->
          <div v-if="isFieldEnabled('nik')">
            <label class="block text-sm font-medium text-gray-700 mb-1">{{ getFieldLabel('nik') }} <span v-if="isFieldRequired('nik')" class="text-red-500">*</span></label>
            <input v-model="formData.nik" :placeholder="getFieldLabel('nik')" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-primary" />
            <p v-if="validate.nik" class="text-xs text-red-500 mt-0.5">{{ validate.nik }}</p>
          </div>

          <!-- Tipe pelanggan -->
          <div v-if="isFieldEnabled('customerType')">
            <label class="block text-sm font-medium text-gray-700 mb-1">{{ getFieldLabel('customerType') }}</label>
            <WSelect v-model="formData.customerType" :options="[{ label: 'Perorangan', value: 'personal' }, { label: 'Bisnis', value: 'business' }, { label: 'Korporat', value: 'corporate' }, { label: 'Pemerintah', value: 'government' }]" class="w-full" />
          </div>

          <!-- Sales -->
          <div v-if="isFieldEnabled('salesId')">
            <label class="block text-sm font-medium text-gray-700 mb-1">{{ getFieldLabel('salesId') }}</label>
            <WSelect v-model="formData.salesId" :options="salesOptions" option-label="name" option-value="id" placeholder="Pilih Sales" clearable class="w-full" />
          </div>

          <!-- Username -->
          <div v-if="isFieldEnabled('username')">
            <label class="block text-sm font-medium text-gray-700 mb-1">{{ getFieldLabel('username') }}</label>
            <input v-model="formData.username" :placeholder="getFieldLabel('username')" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-primary" />
          </div>

          <!-- Password (khusus pendaftaran mitra) -->
          <div v-if="isMitra">
            <label class="block text-sm font-medium text-gray-700 mb-1">Password Akun <span class="text-red-500">*</span></label>
            <input v-model="formData.password" type="password" placeholder="Password untuk login mitra" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-primary" />
            <p v-if="validate.password" class="text-[11px] text-red-500 mt-1">{{ validate.password }}</p>
          </div>

          <!-- Biaya pasang -->
          <div v-if="isFieldEnabled('installationFee')">
            <label class="block text-sm font-medium text-gray-700 mb-1">{{ getFieldLabel('installationFee') }}</label>
            <input v-model="formData.installationFee" type="number" :placeholder="getFieldLabel('installationFee')" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-primary" />
          </div>

          <!-- Foto rumah -->
          <div v-if="isFieldEnabled('housePhoto')">
            <label class="block text-sm font-medium text-gray-700 mb-2">{{ getFieldLabel('housePhoto') }} <span v-if="isFieldRequired('housePhoto')" class="text-red-500">*</span></label>
            <div class="relative border-2 border-dashed rounded-2xl text-center flex items-center justify-center transition-all bg-gray-50/50"
              :class="isDragging ? 'border-indigo-500 bg-indigo-50/50' : 'border-gray-300'"
              @dragenter.prevent="isDragging = true" @dragleave.prevent="isDragging = false" @dragover.prevent @drop.prevent="handleHousePhotoDrop"
              style="cursor:pointer;height:180px" @click="$refs.housePhotoInput.click()">
              <input ref="housePhotoInput" type="file" accept=".jpeg,.jpg,.png" class="hidden" @change="onHousePhotoChange" />
              <template v-if="!previewHousePhoto.image">
                <div class="p-4">
                  <div class="w-12 h-12 bg-white rounded-full flex items-center justify-center mx-auto mb-3 shadow-sm">
                    <WikuIcon name="camera" size="20" class="text-gray-400" />
                  </div>
                  <p class="text-sm font-medium text-gray-600 mb-1">Ambil atau Pilih Foto Rumah</p>
                  <p class="text-xs text-gray-400">Drag & drop atau klik (Max. 3MB)</p>
                </div>
              </template>
              <template v-else>
                <div class="w-full h-full p-2">
                  <img :src="previewHousePhoto.image" class="w-full h-full rounded-xl object-cover" />
                  <button type="button" @click.stop="removeHousePhoto" class="absolute top-2 right-2 w-7 h-7 rounded-full bg-red-500 text-white flex items-center justify-center border-0 cursor-pointer">
                    <WikuIcon name="trash-2" size="13" />
                  </button>
                </div>
              </template>
            </div>
            <p v-if="errorMessage" class="text-xs text-red-500 mt-2">{{ errorMessage }}</p>
          </div>

          <!-- Dokumen -->
          <div v-if="isFieldEnabled('documents')">
            <label class="block text-sm font-medium text-gray-700 mb-1">{{ getFieldLabel('documents') }}</label>
            <p class="text-xs text-gray-400 mb-3">Cth: KTP, NPWP, atau dokumen pendukung lainnya (Maks. 5 file)</p>
            <div class="border border-gray-200 p-4 rounded-xl bg-gray-50/30">
              <p v-if="validateImage" class="text-xs text-red-500 mb-3">{{ validateImage }}</p>
              <div class="flex flex-wrap gap-4">
                <div v-for="(item, i) in documentList" :key="i" class="w-24 flex flex-col gap-1.5">
                  <div class="relative w-24 h-24">
                    <div class="w-full h-full rounded-xl border border-gray-200 bg-white overflow-hidden flex items-center justify-center">
                      <img v-if="['jpg','jpeg','png','image'].includes(item.previewDocumentType)" :src="item.image" class="object-cover w-full h-full" />
                      <WikuIcon v-else :name="item.previewDocumentType === 'pdf' ? 'file-text' : 'file-spreadsheet'" size="28" class="text-gray-400" />
                    </div>
                    <button type="button" @click.prevent="removeDocumentList(i)" class="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center shadow-lg border-2 border-white cursor-pointer">
                      <WikuIcon name="x" size="11" />
                    </button>
                  </div>
                  <p class="truncate text-[10px] text-gray-400 text-center">{{ item.fileName }}</p>
                </div>
                <label v-if="documentList.length < 5" class="cursor-pointer w-24 h-24 rounded-xl border-2 border-dashed border-gray-300 flex flex-col items-center justify-center gap-1 bg-white hover:border-indigo-400">
                  <WikuIcon name="plus" size="16" class="text-gray-400" />
                  <span class="text-[10px] text-gray-400 font-medium">Upload</span>
                  <input accept=".jpg,.jpeg,.png,.xlsx,.pdf" @change="onchangeDocument($event)" type="file" class="hidden" />
                </label>
              </div>
            </div>
          </div>

          <!-- Koordinat -->
          <div v-if="isFieldEnabled('coordinates')">
            <label class="block text-sm font-medium text-gray-700 mb-2">{{ getFieldLabel('coordinates') }} <span v-if="isFieldRequired('coordinates')" class="text-red-500">*</span></label>
            <div class="relative rounded-xl overflow-hidden border border-gray-200 mb-3">
              <div id="mapRegister" class="bg-gray-100" style="height:300px"></div>
              <div class="absolute top-3 right-3 z-[1000] flex flex-col gap-2">
                <div class="bg-white/90 backdrop-blur-md p-1 rounded-xl shadow-lg flex flex-col gap-1 border border-white/20">
                  <button type="button" @click="openMapSatelit" class="w-8 h-8 flex items-center justify-center rounded-lg border-0 cursor-pointer" :class="sateliteMap ? 'bg-indigo-600 text-white' : 'bg-transparent text-gray-500'"><WikuIcon name="map" size="14" /></button>
                  <button type="button" @click="openLabel" class="w-8 h-8 flex items-center justify-center rounded-lg border-0 cursor-pointer" :class="showLabel ? 'bg-indigo-600 text-white' : 'bg-transparent text-gray-500'"><WikuIcon name="info" size="14" /></button>
                </div>
                <div class="bg-white/90 backdrop-blur-md p-1 rounded-xl shadow-lg flex flex-col gap-1 border border-white/20">
                  <button type="button" @click="mapZoomIn" class="w-8 h-8 flex items-center justify-center rounded-lg border-0 cursor-pointer text-gray-700"><WikuIcon name="plus" size="14" /></button>
                  <button type="button" @click="mapZoomOut" class="w-8 h-8 flex items-center justify-center rounded-lg border-0 cursor-pointer text-gray-700"><WikuIcon name="minus" size="14" /></button>
                </div>
                <div class="bg-white/90 backdrop-blur-md p-1 rounded-xl shadow-lg border border-white/20">
                  <button type="button" @click="goToLocation" class="w-8 h-8 flex items-center justify-center rounded-lg border-0 cursor-pointer text-gray-700"><WikuIcon name="crosshair" size="14" /></button>
                </div>
              </div>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="text-[10px] font-bold text-gray-400">LATITUDE</label>
                <input v-model="formData.latitude" readonly class="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-500 outline-none" />
              </div>
              <div>
                <label class="text-[10px] font-bold text-gray-400">LONGITUDE</label>
                <input v-model="formData.longitude" readonly class="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-500 outline-none" />
              </div>
            </div>
          </div>

          <div class="border-t border-gray-100 my-4"></div>

          <button type="submit" :disabled="submitting" class="w-full flex items-center justify-center gap-1.5 py-2 text-sm font-medium text-white bg-primary hover:bg-primary-dark disabled:opacity-60 rounded-lg cursor-pointer border-0">
            <WikuIcon name="check" size="14" /> {{ submitting ? 'Mengirim...' : 'Daftar Sekarang' }}
          </button>
        </form>
      </div>

      <div class="text-center mt-6 text-sm text-gray-400">
        Powered by <span class="font-semibold">PT. Industri Quality Internasional</span>
      </div>
    </div>
  </div>
</template>

<style>
.isp-pin-reg { position: relative; display: flex; flex-direction: column; align-items: center; }
.isp-pin-reg-head {
  width: 32px; height: 32px; border-radius: 50% 50% 50% 0;
  transform: rotate(-45deg); display: flex; align-items: center; justify-content: center;
  background-color: #4F46E5; border: 2px solid white; color: #fff; font-size: 13px;
  box-shadow: 0 4px 12px rgba(79,70,229,0.5);
}
.isp-pin-reg-head i { transform: rotate(45deg); }
</style>
