import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "@/store/auth";
import ApiService from "@/service/ApiService";
import sidebarIsp from "@/assets/data/sidebarIsp.json";

const routePermissions = {};
function collectPermissions(items) {
  (items || []).forEach((item) => {
    if (item.permission) (item.routeName || []).forEach((n) => { routePermissions[n] = item.permission });
  });
}
sidebarIsp.forEach((rail) => {
  if (rail.permission) (rail.routeName || []).forEach((n) => { routePermissions[n] = rail.permission });
  collectPermissions(rail.pages);
  collectPermissions(rail.modules);
  collectPermissions(rail.mapModules);
});
routePermissions["setting_payment_index"] = "setting_view";
routePermissions["setting_billing_index"] = "setting_view";
routePermissions["setting_withdrawal"] = "setting_view";
routePermissions["setting_landing"] = "setting_view";
routePermissions["setting_staff"] = "user_manager_view";
routePermissions["setting_role"] = "user_manager_view";
routePermissions["task_inbox"] = "live_chat_view";
routePermissions["whatsapp_index"] = "live_chat_view";
routePermissions["customer_detail"] = "customer_view";
routePermissions["mitra_detail"] = "mitra_view";

const routes = [
  // Landing Page
  {
    path: "/",
    name: "landing",
    component: () => import("@/views/landing/Index.vue"),
  },
  // Halaman legal (public)
  {
    path: "/privacy-policy",
    name: "privacy_policy",
    component: () => import("@/views/landing/legal/PrivacyPolicy.vue"),
  },
  {
    path: "/terms-of-service",
    name: "terms_of_service",
    component: () => import("@/views/landing/legal/TermsOfService.vue"),
  },
  {
    path: "/tim",
    name: "public_team",
    component: () => import("@/views/landing/TeamPage.vue"),
  },
  // Auth routes (no layout wrapper)
  {
    path: "/login",
    name: "login",
    component: () => import("@/views/auth/Login.vue"),
  },
  {
    path: "/register",
    name: "register",
    component: () => import("@/views/auth/Register.vue"),
  },
  {
    path: "/register/:vendorCode",
    name: "public_register",
    component: () => import("@/views/public/RegisterForm.vue"),
  },
  {
    path: "/auth/otp",
    name: "otp",
    component: () => import("@/views/auth/Otp.vue"),
  },
  // Halaman public pembayaran pelanggan (guest, tanpa auth)
  {
    path: "/member_payment",
    name: "member_payment",
    component: () => import("@/views/public/MemberPayment.vue"),
  },
  {
    path: "/help/:vendorCode",
    name: "public_help",
    component: () => import("@/views/public/Help.vue"),
  },
  // PT. Industri Quality Internasional ISP Dashboard (protected)
  {
    path: "/dashboard",
    name: "dashboard",
    component: () => import("@/layouts/IspLayout.vue"),
    meta: { requiresAuth: true },
    children: [
      {
        path: "",
        name: "dashboard_index",
        component: () => import("@/views/dashboard/Index.vue"),
      },
    ],
  },
  {
    path: "/mitra",
    component: () => import("@/layouts/IspLayout.vue"),
    meta: { requiresAuth: true, ispOnly: true },
    children: [
      {
        path: "",
        component: () => import("@/views/mitra/Index.vue"),
        children: [
          {
            path: "",
            name: "mitra_list",
            component: () => import("@/views/customer/CustomerTab.vue"),
            props: { scope: "mitra" },
          },
          {
            path: "dashboard",
            name: "mitra_dashboard",
            component: () => import("@/views/customer/CustomerDashboard.vue"),
            props: { scope: "mitra" },
          },
          {
            path: "config",
            name: "mitra_config",
            component: () => import("@/views/customer/CustomerConfig.vue"),
            props: { scope: "mitra" },
          },
          {
            path: "register-form-config",
            name: "mitra_register_form_config",
            component: () => import("@/views/customer/RegisterFormConfig.vue"),
            props: { scope: "mitra" },
          },
          {
            path: ":customerCode",
            name: "mitra_detail",
            component: () => import("@/views/mitra/DetailRoute.vue"),
          },
        ],
      },
    ],
  },
  {
    path: "/customer",
    component: () => import("@/layouts/IspLayout.vue"),
    meta: { requiresAuth: true },
    children: [
      {
        path: "",
        component: () => import("@/views/customer/Index.vue"),
        children: [
          {
            path: "",
            name: "customer_list",
            component: () => import("@/views/customer/CustomerTab.vue"),
          },
          {
            path: "dashboard",
            name: "customer_dashboard",
            component: () => import("@/views/customer/CustomerDashboard.vue"),
          },
          {
            path: "config",
            name: "customer_config",
            component: () => import("@/views/customer/CustomerConfig.vue"),
          },
          {
            path: "register-form-config",
            name: "customer_register_form_config",
            component: () => import("@/views/customer/RegisterFormConfig.vue"),
          },
          {
            path: ":customerCode",
            name: "customer_detail",
            component: () => import("@/views/customer/DetailRoute.vue"),
          },
        ],
      },
    ],
  },
  {
    path: "/transaction",
    component: () => import("@/layouts/IspLayout.vue"),
    meta: { requiresAuth: true },
    children: [
      {
        path: "",
        component: () => import("@/views/transaction/Index.vue"),
        children: [
          {
            path: "",
            name: "transaction_list",
            component: () => import("@/views/transaction/RiwayatTransaksi.vue"),
          },
          {
            path: "custom-invoice",
            name: "transaction_invoice_setting",
            component: () => import("@/views/transaction/InvoiceSetting.vue"),
          },
          {
            path: "invoice/:invoiceId",
            name: "transaction_invoice",
            component: () => import("@/views/transaction/ModalInvoice.vue"),
          },
        ],
      },
    ],
  },
  {
    path: "/report",
    component: () => import("@/layouts/IspLayout.vue"),
    meta: { requiresAuth: true },
    children: [
      {
        path: "",
        name: "report_list",
        component: () => import("@/views/report/Index.vue"),
      },
      {
        path: "journal",
        name: "report_journal",
        component: () => import("@/views/report/jurnal/Index.vue"),
      },
    ],
  },
  {
    path: "/setting",
    component: () => import("@/layouts/IspLayout.vue"),
    meta: { requiresAuth: true },
    children: [
      {
        path: "",
        component: () => import("@/views/setting/Index.vue"),
        children: [
          {
            path: "",
            name: "setting_profile",
            component: () => import("@/views/setting/Profile.vue"),
          },
          {
            path: "payment",
            name: "setting_payment_index",
            component: () => import("@/views/setting/Payment.vue"),
          },
          {
            path: "security",
            name: "setting_security",
            component: () => import("@/views/setting/Security.vue"),
          },
          {
            path: "billing",
            name: "setting_billing_index",
            component: () => import("@/views/setting/Billing.vue"),
          },
          {
            path: "landing",
            name: "setting_landing",
            component: () => import("@/views/setting/landing/Index.vue"),
            meta: { ispOnly: true },
          },
        ],
      },
      {
        path: "user-management",
        component: () => import("@/views/setting/UserManagementIndex.vue"),
        children: [
          { path: "", redirect: { name: "setting_staff" } },
          {
            path: "staff",
            name: "setting_staff",
            component: () => import("@/views/setting/StaffIndex.vue"),
          },
          {
            path: "role",
            name: "setting_role",
            component: () => import("@/views/setting/RoleIndex.vue"),
          },
        ],
      },
      {
        path: "withdrawal",
        name: "setting_withdrawal",
        component: () => import("@/views/setting/Withdrawal.vue"),
      },
    ],
  },
  {
    path: "/task",
    component: () => import("@/layouts/IspLayout.vue"),
    meta: { requiresAuth: true },
    children: [
      {
        path: "",
        name: "task_index",
        component: () => import("@/views/task/Index.vue"),
        children: [
          {
            path: ":id",
            name: "task_detail",
            component: () => import("@/views/task/Detail.vue"),
          },
        ],
      },
      {
        path: "inbox",
        name: "task_inbox",
        component: () => import("@/views/task/inbox/Index.vue"),
      },
    ],
  },
  {
    path: "/whatsapp",
    component: () => import("@/layouts/IspLayout.vue"),
    meta: { requiresAuth: true },
    children: [
      {
        path: "",
        name: "whatsapp_index",
        component: () => import("@/views/task/inbox/Index.vue"),
      },
    ],
  },
  {
    path: "/notification",
    component: () => import("@/layouts/IspLayout.vue"),
    meta: { requiresAuth: true },
    children: [
      {
        path: "",
        name: "notification_index",
        component: () => import("@/views/notification/Index.vue"),
        children: [
          {
            path: "",
            name: "notification_list",
            component: () => import("@/views/notification/NotificationList.vue"),
          },
          {
            path: "activity",
            name: "notification_activity",
            component: () => import("@/views/notification/ActivityLog.vue"),
          },
        ],
      },
    ],
  },
  {
    path: "/workspace",
    component: () => import("@/layouts/IspLayout.vue"),
    meta: { requiresAuth: true },
    children: [
      {
        path: "",
        name: "workspace_index",
        component: () => import("@/views/workspace/Index.vue"),
      },
      {
        path: ":slug",
        name: "workspace_page",
        component: () => import("@/views/workspace/Page.vue"),
      },
    ],
  },
  {
    path: "/radius",
    component: () => import("@/layouts/IspLayout.vue"),
    meta: { requiresAuth: true },
    children: [
      {
        path: "",
        name: "radius_index",
        component: () => import("@/views/router/radius/Index.vue"),
      },
    ],
  },
  {
    path: "/master/package",
    component: () => import("@/layouts/IspLayout.vue"),
    meta: { requiresAuth: true },
    children: [
      {
        path: "",
        redirect: { name: "master_package_package" },
      },
      {
        path: "package",
        name: "master_package_package",
        component: () => import("@/views/master/package/Index.vue"),
      },
      {
        path: "tax",
        name: "master_package_tax",
        component: () => import("@/views/master/package/Index.vue"),
      },
      {
        path: "discount",
        name: "master_package_discount",
        component: () => import("@/views/master/package/Index.vue"),
      },
    ],
  },
  {
    path: "/master/region",
    component: () => import("@/layouts/IspLayout.vue"),
    meta: { requiresAuth: true },
    children: [
      {
        path: "",
        name: "master_region",
        component: () => import("@/views/master/region/Index.vue"),
      },
    ],
  },
  {
    path: "/master/smtp",
    component: () => import("@/layouts/IspLayout.vue"),
    meta: { requiresAuth: true },
    children: [
      {
        path: "",
        name: "master_smtp",
        component: () => import("@/views/master/smtp/Index.vue"),
      },
    ],
  },
  {
    path: "/master/chart_of_account",
    component: () => import("@/layouts/IspLayout.vue"),
    meta: { requiresAuth: true },
    children: [
      {
        path: "",
        name: "master_coa",
        component: () => import("@/views/master/coa/Index.vue"),
      },
    ],
  },
  {
    path: "/master/whatsapp_device",
    component: () => import("@/layouts/IspLayout.vue"),
    meta: { requiresAuth: true },
    children: [
      {
        path: "",
        name: "master_whatsapp_device",
        component: () => import("@/views/master/whatsapp_device/Index.vue"),
      },
    ],
  },
  {
    path: "/master/odp",
    component: () => import("@/layouts/IspLayout.vue"),
    meta: { requiresAuth: true },
    children: [
      {
        path: "",
        name: "master_odp",
        component: () => import("@/views/router/odp/Index.vue"),
      },
    ],
  },
  {
    path: "/router/config",
    component: () => import("@/layouts/IspLayout.vue"),
    meta: { requiresAuth: true },
    children: [
      {
        path: "",
        name: "router_index",
        component: () => import("@/views/router/configuration/Index.vue"),
      },
    ],
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

router.beforeEach((to, from, next) => {
  const token = ApiService.getToken();
  const role = localStorage.getItem("role");
  const parentRole = localStorage.getItem("parentRole");
  if (to.meta.requiresAuth && !token) return next("/login");
  if ((to.name === "login" || to.name === "register") && token) return next("/dashboard");
  if (to.meta.ispOnly && role && role !== "isp" && parentRole !== "isp") return next("/dashboard");
  const permission = routePermissions[to.name];
  if (permission) {
    const auth = useAuthStore();
    if (!auth.hasPermission(permission)) return next("/dashboard");
  }
  next();
});

export default router;
