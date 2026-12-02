# Wiku ID - ISP Dashboard

**Aplikasi ISP customize workspace seperti ClickUp.** Dashboard manajemen ISP modern dengan sidebar dua panel (icon rail + menu panel), workspace modular, dan kustomisasi menu. Setiap ISP bisa memilih modul yang sesuai dengan kebutuhannya — konsepnya mirip ClickUp Spaces + Notion Pages tapi khusus untuk operasional ISP.

> **Prinsip desain UI:** alur/flow fitur mengikuti aplikasi Wiku, tetapi **tampilan tidak harus menyalin Wiku**.
> Buat **versi ISP** yang selaras dengan tema aplikasi ini — Tailwind, komponen `ui/*`, `WSelect`, warna
> primary navy, layout padat/konsisten dengan halaman lain. Jangan pakai PrimeVue/Bootstrap.

---

## Daftar Isi

- [Persyaratan Sistem](#persyaratan-sistem)
- [Instalasi](#instalasi)
- [Struktur Proyek](#struktur-proyek)
- [Teknologi](#teknologi)
- [Sidebar](#sidebar)
  - [Rail Icon](#rail-icon)
  - [Panel](#panel)
  - [Workspace Module](#workspace-module)
- [Konfigurasi](#konfigurasi)
- [Autentikasi](#autentikasi)
- [Rute / Halaman](#rute--halaman)
- [State Management (Pinia)](#state-management-pinia)
- [API Service](#api-service)
- [Dark Mode](#dark-mode)
- [Pengembangan](#pengembangan)

---

## Persyaratan Sistem

- **Node.js** v18 atau lebih baru
- **npm** v9 atau lebih baru
- **Backend**: [backend_wiku](https://github.com/your-repo/backend_wiku) (port 8000)

---

## Instalasi

```bash
cd isp_dashboard
npm install
npm run dev       # development di http://localhost:8000
npm run build     # build production ke dist/
npm run preview   # preview hasil build
```

---

## Struktur Proyek

```
isp_dashboard/
├── .env
├── index.html
├── package.json
├── vite.config.js
├── public/img/logo/
└── src/
    ├── main.js
    ├── App.vue
├── assets/
│   ├── css/main.css          # Global styles + Tailwind
│   ├── data/
│   │   ├── sidebarIsp.json      # Konfigurasi sidebar rail & panel
│   │   └── permissions.json     # Struktur hak akses role
├── components/
│   ├── SidebarIsp.vue        # Sidebar ClickUp-style (rail + panel)
│   ├── WikuIcon.vue          # Dynamic Lucide icon component
│   └── ui/                   # Custom UI components
│       ├── WButton.vue
│       ├── WInput.vue
│       ├── WSelect.vue
│       ├── WTag.vue
│       ├── WAvatar.vue
│       ├── WDialog.vue
│       ├── WToast.vue
│       ├── WConfirm.vue
│       └── WSkeleton.vue
├── composables/
│   └── useDarkMode.js
├── directives/
│   └── tooltip.js
├── layouts/
│   └── IspLayout.vue         # Layout utama (sidebar + header)
├── router/index.js
├── service/
│   ├── ApiService.js
│   └── Helper.js
├── store/
│   ├── auth.js
│   ├── toast.js
│   ├── confirm.js
│   └── modules/
│       ├── customer.js
│       ├── dashboard.js
│       └── mitra.js
    └── views/
        ├── auth/ (Login, Register, Otp)
        ├── customer/
        ├── dashboard/
        ├── landing/ (Hero, Feature, Pricing, Faq, Footer)
        ├── report/
        ├── setting/
        ├── transaction/
        └── mitra/ (Index, Detail)
```

---

## Teknologi

| Teknologi | Versi | Kegunaan |
|-----------|-------|----------|
| Vue 3 | ^3.5 | Framework frontend |
| Vite | ^6.3 | Build tool & dev server |
| Tailwind CSS | ^4.1 | Utility CSS framework (all styling) |
| Lucide | latest | Icon set (via `@lucide/vue`) |
| Pinia | ^2.2 | State management |
| Vue Router | ^4.5 | Routing |
| Axios | ^1.7 | HTTP client |
| Day.js | ^1.11 | Date formatting |
| Chart.js | ^4.4 | Charting library |

---

## Sidebar

Sidebar terinspirasi dari ClickUp / VS Code — terdiri dari **Rail** (icon bar) dan **Panel** (menu list).

### Rail Icon

Rail kiri (52px) berisi ikon navigasi utama:

| Ikon (Lucide) | Label | Tipe | Panel / Halaman |
|---------------|-------|------|-----------------|
| `home` | Dashboard | Direct | Pelanggan, Mitra, Tiket, Wilayah |
| `credit-card` | Billing & Transaksi | Panel | Riwayat, Monitoring, Laporan |
| `network` | Core Network | Panel | Mikrotik, Radius, ACS, ODP |
| `layout-grid` | Workspace | Panel | Module dinamis (Paket, SMTP, Voucher, dll) |

### Interaksi

- **Hover** rail → panel muncul (temporary)
- **Klik** rail panel → pin panel (stays)
- **Klik rail sama** → unpin
- **Klik Dashboard** → navigate ke `/dashboard`
- **Mouse leave** sidebar → hover state clear

### Panel

Panel (default 212px, resizable 180–360px) menampilkan daftar menu rail yang aktif. Setiap panel punya tombol **"+ Baru"** untuk quick create.

### Workspace Module

Workspace memungkinkan user **menambah/menghapus module sendiri**. Module disimpan di `localStorage` dengan key `workspaceEnabled`.

- **+ Tambah Module** — popover grid 2 kolom berisi module yang tersedia
- Module yang sudah aktif muncul dengan ikon warna dan tombol hapus (🗑)
- Konfigurasi di `sidebarIsp.json` bagian `workspace.modules`

---

## Konfigurasi

### Environment Variables (`.env`)

```env
VITE_APP_BASE_URL=http://localhost:8000/api
VITE_APP_WS=http://localhost:8000
```

### User Management (Staff & Role)

Halaman terpadu di `/setting/user-management` dengan tab **Staff** dan **Role**.

#### Staff (`/setting/user-management/staff`)

- **List Staff** — tampilkan semua user ISP dengan avatar, nama, email, role, status
- **Hapus Staff** — hapus user dengan konfirmasi
- **Search** — filter by nama/email/role

**API Endpoints:**
| Method | Endpoint | Keterangan |
|--------|----------|------------|
| GET | `isp/user/list` | List staff (support `?search=`) |
| DELETE | `isp/user/delete/:id` | Hapus staff |

#### Role (`/setting/user-management/role`)

- **Default Admin** — role system dengan full permissions, tidak bisa diedit/dihapus
- **CRUD Role** — Tambah, edit, hapus role kustom (role `isSystem` tidak bisa dihapus/diedit)
- **Permission Grid** — Pilih hak akses per kategori (Dashboard, Pelanggan, Mitra, Mikrotik, Wilayah, dll)
- **Template Cepat** — Gunakan template (Admin, Operator, Teknisi, CS, Sales) untuk auto-fill permissions
- **Detail Role** — Lihat daftar hak akses per kategori

**Struktur data permissions:** `src/assets/data/permissions.json`
```json
{
  "Dashboard": [
    { "label": "Tampil", "slug": "dashboard_view" }
  ],
  "Pelanggan": [
    { "label": "Tampil", "slug": "customer_view" },
    { "label": "Tambah", "slug": "customer_create" }
  ]
}
```

**API Endpoints:**
| Method | Endpoint | Keterangan |
|--------|----------|------------|
| GET | `isp/role/list` | List role (support `?search=`) |
| POST | `isp/role/create` | Tambah role baru |
| PUT | `isp/role/update/:id` | Update role |
| DELETE | `isp/role/delete/:id` | Hapus role |

**Komponen UI:** Semua komponen UI adalah custom dengan Tailwind CSS (`ui/WButton`, `ui/WInput`, `ui/WSelect`, `ui/WTag`, dll).

### Sidebar Menu

Daftar rail, panel, module dikonfigurasi via `src/assets/data/sidebarIsp.json`:

```json
{
  "id": "dashboard",
  "icon": "layout-dashboard",
  "label": "Dashboard",
  "type": "direct",
  "route": "/dashboard",
  "pages": [...]
}
```

**Tipe rail:**
- `direct` — navigate langsung, panel bisa punya `pages`
- `panel` — buka panel dengan daftar `pages`
- `workspace` — panel dinamis dengan `modules` (user bisa enable/disable)

### Tailwind CSS 4

Menggunakan `@theme inline` dengan CSS variables untuk dark mode:

```css
@theme inline {
  --font-family-sans: "Inter", ui-sans-serif, system-ui, sans-serif;
}
```

Warna global didefinisikan via CSS variables di `:root` dan `.dark`.

### WikuIcon

Gunakan `<WikuIcon>` untuk render Lucide icon:

```vue
<WikuIcon name="home" size="16" color="#769cfb" />
```

Nama icon mengikuti kebab-case Lucide (`users`, `credit-card`, `building-2`, dll).

---

## Autentikasi

1. Login → `auth.login()` POST `/login` → dapat `accessToken`
2. Token simpan di `localStorage`
3. `ApiService.setHeader()` set Authorization header
4. Route guard cek token, redirect ke `/login` jika tidak valid
5. 403 interceptor → auto logout

---

## Rute / Halaman

| Path | Nama Route | Auth | Layout |
|------|-----------|------|--------|
| `/` | `landing` | ✗ | - |
| `/login` | `login` | ✗ | - |
| `/register` | `register` | ✗ | - |
| `/auth/otp` | `otp` | ✗ | - |
| `/dashboard` | `dashboard_index` | ✓ | IspLayout |
| `/mitra` | `mitra_list` | ✓ | IspLayout |
| `/mitra/:id` | `mitra_detail` | ✓ | IspLayout |
| `/customer` | `customer_list` | ✓ | IspLayout |
| `/transaction` | `transaction_list` | ✓ | IspLayout |
| `/transaction/monitoring` | `transaction_monitoring` | ✓ | IspLayout |
| `/report` | `report_list` | ✓ | IspLayout |
| `/setting` | `setting_index` | ✓ | IspLayout |
| `/setting/user-management` | — | ✓ | IspLayout (tab: Staff default) |
| `/setting/user-management/staff` | `setting_staff` | ✓ | IspLayout |
| `/setting/user-management/role` | `setting_role` | ✓ | IspLayout |

---

## State Management (Pinia)

### auth.js
```js
useAuthStore()
- user, isAuth, loading, notifications, totalUnread
- checkAuth(), login(creds), logout()
```

### modules/mitra.js
```js
useMitraStore()
- list, totalRows, detail, stats, loading
- fetchMitra(params), fetchDetail(id), fetchStats(id)
```

### modules/dashboard.js
```js
useDashboardStore()
- summary, revenue, charts, topCompanies, recentTransactions
- fetchAnalytics()
```

### modules/customer.js
```js
useCustomerStore()
- list, totalRows, loading
- fetchCustomersByMitra(mitraId, params)
```

---

## API Service

Semua HTTP via `ApiService` (Axios wrapper):

```js
ApiService.query(resource, params)   // GET
ApiService.get(resource, slug)       // GET with param
ApiService.post(resource, params)    // POST
ApiService.put(resource, params)     // PUT
ApiService.delete(resource)          // DELETE
```

---

## Dark Mode

Composable `useDarkMode()`:
- State di `localStorage('darkMode')`
- Toggle class `.dark` di `<html>`
- Semua warna menyesuaikan via CSS variables di `.dark` selector

---

## Pengembangan

### Menambahkan Rail/Module Baru

1. Tambah entry di `src/assets/data/sidebarIsp.json`
2. Untuk workspace module: tambah ke array `workspace.modules` dengan nama, route, icon, dan color
3. Untuk rail panel: tambah rail baru dengan `type: "panel"` dan `pages`

### Menambahkan Halaman Baru

1. Buat file `.vue` di `src/views/`
2. Tambah route di `src/router/index.js`
3. Sidebar akan otomatis mendeteksi dari `sidebarIsp.json`

### Ikon

Semua ikon menggunakan **Lucide** via `<WikuIcon name="..." />`. Daftar ikon: https://lucide.dev/icons

---

## Deployment

```bash
npm run build   # hasil di dist/
```

Deploy `dist/` ke web server. Konfigurasi Nginx SPA:

```nginx
location / {
    try_files $uri $uri/ /index.html;
}
```

Set `VITE_APP_BASE_URL` ke URL backend production.
