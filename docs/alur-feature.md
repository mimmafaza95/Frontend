# Alur Fitur ISP Dashboard

## 1. MikroTik / Router Configuration

### Halaman
`/router/config` → `src/views/router/configuration/Index.vue`

### Flow
```
ISP Login → Sidebar → Core Network → MikroTik
```

### Fitur
| Aksi | Frontend | Backend |
|------|----------|---------|
| List | `useMikrotikStore.fetchMikrotik()` | `GET /isp/mikrotik/list` |
| Tambah | `mikrotik.createMikrotik(payload)` | `POST /isp/mikrotik/create` |
| Edit | `mikrotik.updateMikrotik(id, payload)` | `PUT /isp/mikrotik/update/:id` |
| Hapus | `mikrotik.deleteMikrotik(id)` | `DELETE /isp/mikrotik/delete/:id` |
| Test | `mikrotik.testConnection(id)` | `POST /isp/mikrotik/test_connection/:id` |
| Summary | `ApiService.get("isp/mikrotik/summary", id)` | `GET /isp/mikrotik/summary/:id` |
| Health + AI | `ApiService.get("isp/mikrotik/health", id)` | `GET /isp/mikrotik/health/:id` |
| Request VPN | `ApiService.post("isp/mikrotik/request_vpn/:id")` | `POST /isp/mikrotik/request_vpn/:id` |
| List Profile | `ApiService.query("isp/mikrotik/list_profile")` | `GET /isp/mikrotik/list_profile` |

### Komponen
| Komponen | File | Fungsi |
|----------|------|--------|
| Index.vue | `views/router/configuration/Index.vue` | Halaman utama (grid/table, search, CRUD) |
| MikrotikSummary.vue | `components/MikrotikSummary.vue` | Modal summary + health + AI analysis + logs |
| RequestVpn.vue | `components/RequestVpn.vue` | Modal request VPN untuk device public |
| CopyScript.vue | `components/CopyScript.vue` | Modal copy L2TP script untuk device VPN |

### Access Mode
- **Public** — koneksi langsung ke IP public MikroTik
- **Privat (VPN)** — koneksi via tunnel VPN isp

### Backend Controller
`Backend/src/controller/isp/mikrotikController.js`

---

## 2. Paket Internet (Package)

### Halaman
`/master/package` → `src/views/master/package/Index.vue`

### Flow
```
Sidebar → Workspace → Paket & Diskon
```
3 tab: **Paket** | **Pajak** | **Diskon**

### Fitur Paket
| Aksi | Frontend | Backend |
|------|----------|---------|
| List | `ApiService.query("isp/package/list", { params })` | `GET /isp/package/list` |
| Tambah | `ApiService.post("isp/package/create", payload)` | `POST /isp/package/create` |
| Edit | `ApiService.put("isp/package/update/:id", payload)` | `PUT /isp/package/update/:id` |
| Hapus | `ApiService.delete("isp/package/delete/:id")` | `DELETE /isp/package/delete/:id` |

### Form Fields
| Field | Tipe | Keterangan |
|-------|------|------------|
| `name` | string | Nama paket |
| `packageType` | enum: ppoe/hotspot/static | Tipe paket |
| `price` | number | Harga |
| `type` | enum: monthly/voucher | Tipe hotspot (otomatis monthly untuk ISP) |
| `resellerPrice` | number | Harga reseller (hanya untuk voucher) |
| `mappingProfile` | array | Mapping profile per router `[{ vendorMikrotikId, profile, profileId }]` |

### Mapping Profile
- Untuk PPPoE → fetch `/ppp/profile/print` dari MikroTik
- Untuk Hotspot → fetch `/ip/hotspot/user/profile/print` dari MikroTik
- Untuk Static → tidak ada mapping profile
- Profile disimpan di tabel `mapping_profiles`, bukan di `vendor_package`

### Backend
`Backend/src/controller/isp/packageController.js`

### Model
`VendorPackage` (tabel `vendor_package`) — paket internet yang dijual ke pelanggan

### Pagination
Server-side: `?page=1&pageSize=10&search=...`

---

## 3. Pelanggan (Customer)

### Halaman
`/customer` → `src/views/customer/Index.vue`

### Flow
```
Sidebar → Dashboard → Pelanggan
├── Filter by Mitra → lihat pelanggan mitra tertentu
└── Tombol "+ Pelanggan" → buka modal AddCustomer
```

### Fitur
| Aksi | Frontend | Backend |
|------|----------|---------|
| List by Mitra | `ApiService.get("isp/mitra/customer/:id")` | `GET /isp/mitra/customer/:id` |
| Tambah Direct | `ApiService.post("isp/member/create", payload)` | `POST /isp/member/create` |
| List Mitra | `useMitraStore.fetchMitra()` | `GET /isp/mitra/list` |

---

### Modal Tambah Pelanggan

**File:** `src/views/customer/AddCustomer.vue`

**State Management:** `useCustomerFormStore` (Pinia) — persist ke `sessionStorage`, tidak hilang walau dialog ditutup. Reset otomatis setelah submit sukses.

**5 Tab:**

| # | Tab | Component | Isi |
|---|-----|-----------|-----|
| 0 | **Biodata** | inline | Server, nama, WA, email, password, tipe servis, paket, harga, pilih akun existing / input baru, alamat, wilayah |
| 1 | **Dokumen** | `DocumentForm.vue` | Tanggal daftar, tanggal instalasi, tipe pelanggan, NIK, upload foto rumah, upload dokumen lain |
| 2 | **Tagihan** | `TabBilling.vue` | Tipe penagihan (siklus tetap / masa aktif), buat invoice otomatis, tanggal penagihan, jatuh tempo, isolir |
| 3 | **Pajak & Diskon** | `TabTax.vue` | Pilih diskon, kena pajak toggle, pilih master pajak, kalkulasi inklusif/eksklusif, BHP/USO |
| 4 | **Instalasi** | inline | Biaya pasang / aktivasi |

---

### Alur Biodata (Tab 0)

```
User pilih Server (MikroTik)
  → pilih Tipe Servis (Hotspot / PPPoE / Static)
      → reset paket & harga
      → filter paket sesuai tipe
  → pilih Paket
      → auto-fill harga dari paket
      → jika "Buat akun baru" TIDAK dicentang:
          → fetch akun existing dari MikroTik
          → tampil searchable select dropdown
          → pilih akun → auto-fill username & password
      → jika "Buat akun baru" dicentang:
          → input manual username & password
```

### Sub Components

#### DocumentForm.vue
`src/views/customer/components/DocumentForm.vue`

| Field | Tipe | Keterangan |
|-------|------|------------|
| Tanggal Daftar | WDatePicker | |
| Tanggal Instalasi | WDatePicker | |
| Tipe Pelanggan | select | Perorangan / Bisnis / Korporat / Pemerintah |
| NIK | text | Opsional |
| Foto Rumah | file upload | Drag & drop / klik, max 3MB, format .jpg/.png |
| Dokumen Lainnya | file upload | Max 5 file, format .jpg/.png/.pdf/.xlsx |

#### TabBilling.vue
`src/views/customer/components/TabBilling.vue`

| Field | Tipe | Default |
|-------|------|---------|
| Tipe Penagihan | radio | fixed (Siklus Tetap) / rolling (Masa Aktif) |
| Buat Invoice | checkbox | true |
| Tanggal Penagihan | select 1-29 | 15 |
| Jatuh Tempo (H+) | number | 5 |
| Isolir (H+) | number | 3 |

#### TabTax.vue
`src/views/customer/components/TabTax.vue`

| Field | Tipe | Keterangan |
|-------|------|------------|
| Diskon | select | Opsional, ambil dari `isp/discount/list` |
| Kena Pajak | checkbox | |
| Tipe Pajak | select | Ambil dari `isp/tax/list` |
| Termasuk Pajak | checkbox | Inclusive / Exclusive |
| Kalkulasi | auto | Tampil subtotal, diskon, PPN, BHP, USO, total |

**Rumus kalkulasi:**
```
Inclusive: DPP = Harga / (1 + rate), PPN = DPP * rate
Exclusive: PPN = Harga * rate, Total = Harga + PPN
BHP = (Harga - Diskon) * bhpPercentage / 100
USO = (Harga - Diskon) * usoPercentage / 100
```

---

### Backend

**Controller:** `Backend/src/controller/isp/memberController.js`

**Endpoint:**
| Method | Endpoint | Fungsi |
|--------|----------|--------|
| POST | `/isp/member/create` | Buat pelanggan baru |

**Data yang dikirim:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "***",
  "whatsappNo": "08123456789",
  "username": "john_pppoe",
  "accountPassword": "secret123",
  "memberType": "ppoe",
  "mikrotikId": 1,
  "vendorPackageId": 5,
  "price": 150000,
  "autoSuspend": true,
  "isNewUser": true
}
```

**Flow backend:**
```
1. Cari CompanyInformation ISP
2. Cari Vendor (buat baru jika belum ada)
3. Cari atau buat Users (jika ada email/password)
4. Cari Package → ambil MappingProfile
5. Set profile name dari mapping profile yang cocok dengan MikroTik
6. Create Member record
7. Return { id, customerCode }
```

---

## 4. Mitra Management

### Halaman
- List: `/mitra` → `src/views/mitra/Index.vue`
- Detail: `/mitra/:id` → `src/views/mitra/Detail.vue`

### Flow
```
Sidebar → Dashboard → Mitra
```

### Fitur
| Aksi | Frontend | Backend |
|------|----------|---------|
| List | `useMitraStore.fetchMitra()` | `GET /isp/mitra/list` |
| Detail | `useMitraStore.fetchDetail(id)` | `GET /isp/mitra/detail/:id` |
| Stats | `useMitraStore.fetchStats(id)` | `GET /isp/mitra/stats/:id` |
| Pelanggan | `ApiService.get("isp/mitra/customer/:id")` | `GET /isp/mitra/customer/:id` |

### Backend
`Backend/src/controller/isp/mitraController.js`

### Model Relasi
```
CompanyInformation { ispId: Users.id }  → Mitra
  └── userId → Users.id (si vendor/mitra)
        └── Vendor → VendorMikrotik → Member (pelanggan mitra)
```

---

## 5. Registrasi ISP

### Halaman
`/register` → `src/views/auth/Register.vue`

### Flow
```
Step 1: Biodata (nama, email, WA, password)
  │  POST /isp/check-register { email, whatsappNo }
  │  → validasi email & WA tidak terdaftar
  │
Step 2: Pilih Paket + Nama Perusahaan
  │
Step 3: Konfirmasi
  │  POST /isp/register { name, email, password, whatsappNo, companyName, ... }
  │  → create Users (role: "isp") + CompanyInformation
  │  → set listPermissionIsp (62 permission slugs)
  │  → generate OTP
  │
  └─ → /auth/otp → verifikasi → /dashboard
```

### Backend
| Endpoint | Controller | Keterangan |
|----------|------------|------------|
| `POST /isp/register` | `isp/authController.js` | Register ISP baru |
| `POST /isp/check-register` | `authentication.js` | Cek email/WA sudah terdaftar |

### Normalisasi WhatsApp
Semua format (`+62 895-xxx`, `62895xxx`, `0895xxx`) → `0895xxx`

### Permission
`listPermissionIsp.js` — 62 slug khusus ISP:
```
dashboard_view, customer_view, mitra_view, transaction_view,
mikrotik_view, package_pppoe_view, odp_view, acs_view,
inventory_view, smtp_view, voucher_view, setting_view, ...
```

---

## 6. Route ISP

### Struktur Route

| Prefix | Middleware | File | Keterangan |
|--------|------------|------|------------|
| `/isp/register` | None | `routes/isp/auth.js` | Public |
| `/isp/check-register` | None | `routes/isp/auth.js` | Public |
| `/isp/*` (lainnya) | `verifyToken + RoleIsp` | `routes/index.js` | Protected |

### Daftar Endpoint ISP

#### Auth (public — `routes/isp/auth.js`)
```
POST /isp/register
POST /isp/check-register
```

#### Protected (`routes/index.js` — via verifyToken + RoleIsp)
```
GET    /isp/dashboard/analytics
GET    /isp/mitra/list
GET    /isp/mitra/detail/:id
GET    /isp/mitra/stats/:id
GET    /isp/mitra/customer/:id
GET    /isp/mikrotik/list
POST   /isp/mikrotik/create
PUT    /isp/mikrotik/update/:id
DELETE /isp/mikrotik/delete/:id
POST   /isp/mikrotik/test_connection/:id
GET    /isp/mikrotik/summary/:id
GET    /isp/mikrotik/health/:id
POST   /isp/mikrotik/request_vpn/:id
GET    /isp/mikrotik/list_profile
GET    /isp/package/list
POST   /isp/package/create
PUT    /isp/package/update/:id
DELETE /isp/package/delete/:id
POST   /isp/member/create
```

---

## 7. Error Handling

### Backend Error Messages
Sequelize error names (`SequelizeValidationError`, `SequelizeUniqueConstraintError`) sudah diganti dengan pesan asli:
| Sebelum | Sesudah |
|---------|---------|
| `"SequelizeValidationError"` | `"Email sudah terdaftar"` |
| `error["name"]` | `errorsAll[0].message` |
| `error.toString()` | `error.message` |

### Frontend Error Display
- Inline validation errors di bawah tiap field (border merah + text merah)
- Toast notification untuk error umum
- Error path dari API otomatis mapping ke field yang sesuai

---

## 8. File Changed / Created

### Backend (`Backend/`)

| File | Status |
|------|--------|
| `src/controller/isp/authController.js` | 🆕 Baru |
| `src/controller/isp/packageController.js` | 🆕 Baru |
| `src/controller/isp/memberController.js` | 🆕 Baru |
| `src/config/listPermissionIsp.js` | 🆕 Baru |
| `src/controller/authentication.js` | ✏️ Ditambah (`checkRegister`, fix error msg, `checkVerified`, `refreshTokenData`) |
| `src/controller/isp/mikrotikController.js` | ✏️ Ditambah (`getIspMikrotikHealth`, `getIspMikrotikProfileList`) |
| `src/controller/ispPackageController.js` | ✏️ Ditambah (create, update, delete) |
| `src/routes/index.js` | ✏️ Ditambah route ISP |
| `src/routes/auth.js` | ✏️ Dibersihkan (route ISP pindah) |
| `src/routes/isp/auth.js` | 🆕 Baru (isi route ISP auth) |

### Frontend (`isp_dashboard/`)

| File | Status |
|------|--------|
| `src/views/router/configuration/Index.vue` | 🔗 Connect backend, hapus dummy |
| `src/views/router/configuration/components/MikrotikSummary.vue` | ⬆️ Upgrade (health + AI + logs) |
| `src/views/router/configuration/components/RequestVpn.vue` | 🆕 Baru |
| `src/views/router/configuration/components/CopyScript.vue` | 🆕 Baru |
| `src/views/master/package/Index.vue` | 🔗 Connect backend, mapping profile, 3 tab |
| `src/views/customer/Index.vue` | 🔗 Connect backend (filter mitra, list via API) |
| `src/views/customer/AddCustomer.vue` | 🆕 Baru (modal tambah pelanggan) |
| `src/views/mitra/Index.vue` | 🔗 Connect backend via store |
| `src/views/auth/Register.vue` | ✏️ Step persist, validasi step 1, normalisasi WA |
| `src/components/ui/WToast.vue` | ✏️ Fix background transparan → blurred |

---

## 9. Riwayat & Notifikasi Up/Down

### Alur
```
Test Koneksi / Simpan Paket
  → backend tanam script RouterOS ke profile (on-up/on-down, on-login/on-logout)
  → script POST /session_event (auth: sessionToken)
  → webhook catat member_session_history + sinkron Member.isConnected
  → emit socket "member:status:update" ke room company_<pemilikMember>
      → App.vue: toast (batching 5 detik, gate config isToastUp/isToastDown)
      → CustomerTab: refresh tabel badge status
```

### Setting (tab Konfigurasi Monitoring)
- `src/views/customer/CustomerConfig.vue` → section **"Notifikasi Down / Up"**
  (checkbox Down/Up + tombol Test) di kolom Konfigurasi Global.
- Test → `POST /isp/monitoring/test_session_toast` `{down, up}`.
- Simpan → `POST /isp/monitoring/save` (field `isToastDown`/`isToastUp` ikut terkirim).

### Riwayat (tab Pelanggan)
- Tombol ikon **history** di samping nama pelanggan → `ModalHistoryConnection.vue`.
- Endpoint: `GET /isp/member/session_history/:id?page&pageSize&search&event&dateFrom&dateTo`.
- Kolom: Waktu, Status (Up/Down), Durasi, IP, MAC, Interface, Router.

### Backend
| Aksi | Endpoint / File |
|------|-----------------|
| Webhook event dari MikroTik | `POST /session_event` → `controller/webhook.js` `receiveSessionEvent` |
| Riwayat per pelanggan | `GET /isp/member/session_history/:id` → `controller/vendor/memberController.js` `getSessionHistory` |
| Test toast | `POST /isp/monitoring/test_session_toast` → `controller/vendor/memberMonitoring.js` `testSessionToast` |
| Tanam script | `src/helper/generateSessionScript.js` `installSessionScripts(mikrotikId)` |
| Pemicu | test koneksi (`controller/isp/mikrotikController.js`) + create/update paket (`controller/isp/packageController.js`) |

### Model & Migration
- `MemberSessionHistory` (tabel `member_session_history`) — migration `20261214000001`.
- Kolom `isToastUp`/`isToastDown` di `member_monitoring_config` — migration `20261214000002`.

### File Changed
| File | Status |
|------|--------|
| `backend/src/helper/generateSessionScript.js` | 🆕 Baru |
| `backend/src/models/MemberSessionHistory.js` | 🆕 Baru |
| `backend/src/controller/webhook.js` | ✏️ Tambah `receiveSessionEvent` |
| `backend/src/controller/vendor/memberController.js` | ✏️ Tambah `getSessionHistory` |
| `backend/src/controller/vendor/memberMonitoring.js` | ✏️ Field toast + `testSessionToast` |
| `backend/src/controller/isp/mikrotikController.js` | ✏️ Trigger install saat test koneksi |
| `backend/src/controller/isp/packageController.js` | ✏️ Trigger install saat simpan paket |
| `frontend/src/views/customer/CustomerConfig.vue` | ✏️ Section Notifikasi Down/Up |
| `frontend/src/views/customer/components/ModalHistoryConnection.vue` | 🆕 Baru |
| `frontend/src/views/customer/CustomerTab.vue` | ✏️ Tombol riwayat + socket refresh |
| `frontend/src/App.vue` | ✏️ Toast batching global |
