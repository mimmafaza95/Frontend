import { defineStore } from "pinia";
import { ref, computed } from "vue";
import ApiService from "@/service/ApiService";

export const useAuthStore = defineStore("auth", () => {
  const user = ref(null);
  const role = ref(null);
  const parentRole = ref(null);
  const permissions = ref([]);
  const isMainAccount = ref(true);
  const isAuth = ref(false);
  const loading = ref(true);
  const notifications = ref([]);
  const totalUnread = ref(0);

  const isAuthenticated = computed(() => !!isAuth.value);
  const isIsp = computed(() => role.value === "isp" || (role.value === "vendor" && parentRole.value === "isp"));
  const isMitra = computed(() => role.value === "vendor" && parentRole.value !== "isp");
  const isSubAccount = computed(() => !isMainAccount.value);
  const roleName = computed(() => user.value?.user?.roleName || user.value?.roleName || null);
  const isFullAdmin = computed(() => role.value === "isp" || (isIsp.value && roleName.value === "Full Admin"));

  function setUserData(data) {
    if (!data) return;
    const u = data.users || data.user || data;
    if (u) {
      user.value = u;
      permissions.value = Array.isArray(u.permission) ? u.permission : [];
      if (typeof u.isMainAccount === "boolean") isMainAccount.value = u.isMainAccount;
    }
    if (data.role) role.value = data.role;
    if ("parentRole" in data) parentRole.value = data.parentRole;
  }

  function hasPermission(slug) {
    if (!slug) return true;
    if (isFullAdmin.value) return true;
    if (!permissions.value.length) return true;
    return permissions.value.includes(slug);
  }

  function hasAnyPermission(slugs) {
    if (!slugs || !slugs.length) return true;
    if (isFullAdmin.value) return true;
    if (!permissions.value.length) return true;
    return slugs.some((s) => permissions.value.includes(s));
  }

  async function checkAuth() {
    try {
      const res = await ApiService.query("token");
      if (res.data.success) {
        isAuth.value = true;
        setUserData(res.data);
        if (role.value && !ApiService.isImpersonating()) {
          localStorage.setItem("role", role.value);
          localStorage.setItem("parentRole", parentRole.value || "");
        }
      }
    } catch {
      isAuth.value = false;
      user.value = null;
      role.value = null;
      parentRole.value = null;
      permissions.value = [];
      isMainAccount.value = true;
    } finally {
      loading.value = false;
    }
  }

  async function fetchNotifications(params = {}) {
    const res = await ApiService.query("notification", { params });
    if (res.data?.success && res.data.data) {
      notifications.value = res.data.data.rows || [];
      totalUnread.value = res.data.data.totalUnRead || 0;
    }
    return res.data;
  }

  async function login(credentials) {
    const res = await ApiService.post("login", credentials);
    if (res.data.success) {
      localStorage.setItem("accessToken", res.data.accessToken);
      const storedId = res.data.userId ?? res.data.user?.id ?? res.data.users?.id;
      if (storedId != null) localStorage.setItem("userId", storedId);
      ApiService.setHeader();
      setUserData(res.data);
      if (role.value) {
        localStorage.setItem("role", role.value);
        localStorage.setItem("parentRole", parentRole.value || "");
      }
      isAuth.value = true;
    }
    return res.data;
  }

  function logout() {
    if (ApiService.isImpersonating()) {
      ApiService.clearImpersonateToken();
      isAuth.value = false;
      user.value = null;
      role.value = null;
      parentRole.value = null;
      permissions.value = [];
      isMainAccount.value = true;
      return;
    }
    localStorage.removeItem("accessToken");
    localStorage.removeItem("userId");
    localStorage.removeItem("role");
    localStorage.removeItem("parentRole");
    isAuth.value = false;
    user.value = null;
    role.value = null;
    parentRole.value = null;
    permissions.value = [];
    isMainAccount.value = true;
  }

  return { user, role, parentRole, permissions, isMainAccount, isAuth, loading, notifications, totalUnread, isAuthenticated, isIsp, isMitra, isSubAccount, roleName, isFullAdmin, hasPermission, hasAnyPermission, checkAuth, fetchNotifications, login, logout };
});
