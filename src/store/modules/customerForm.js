import { defineStore } from "pinia";
import { ref, watch } from "vue";

const STORAGE_KEY = "isp_customer_form";

function load(key) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    if (saved && typeof saved === "object") return saved;
  } catch {}
  return null;
}

function save(key, data) {
  try {
    sessionStorage.setItem(key, JSON.stringify(data));
  } catch {}
}

export const useCustomerFormStore = defineStore("customerForm", () => {
  const defaults = {
    name: "", email: "", password: "", whatsappNo: "",
    username: "", accountPassword: "", address: "",
    memberType: "ppoe", mitraCompanyId: "", mikrotikId: "",
    vendorPackageId: "", vendorRegionId: "", vendorOdpId: "", odpPort: "",
    price: "", installationFee: "", autoSuspend: true, isNewUser: false, useRadius: false,
    billingDate: 15, billingType: "fixed", dueDateInterval: 5, isolirInterval: 3, createInvoice: true,
    taxable: false, inclusiveTax: false, taxMasterId: null, discountMasterId: null,
    nik: "", registeredDate: "", installationDate: "",
    customerType: "perorangan", account: null,
    imageHome: "", latitude: "", longitude: "",
    coaAccountId: null,
    salesId: "",
    documentList: [],
  };

  const saved = load(STORAGE_KEY);
  const data = ref(saved ? { ...defaults, ...saved } : { ...defaults });

  watch(data, () => save(STORAGE_KEY, data.value), { deep: true });

  function reset() {
    data.value = { ...defaults };
    sessionStorage.removeItem(STORAGE_KEY);
  }

  return { data, reset };
});
