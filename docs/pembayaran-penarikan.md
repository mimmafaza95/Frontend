# Pembayaran & Penarikan Dana (ISP & Mitra)

Fitur pengaturan pembayaran (payment gateway Tripay, biaya admin, metode pembayaran aktif, rekening)
dan penarikan dana mitra ke ISP.

## Prinsip

- **Satu payment gateway: Tripay** untuk ISP dan seluruh mitra. Mitra tidak mengelola kredensial
  sendiri; mereka memakai konfigurasi Tripay milik ISP.
- ISP menginput kredensial Tripay; mitra hanya memilih **Metode Pembayaran Aktif**.
- **ISP tidak mengajukan penarikan** (uang settlemen masuk ke ISP). Hanya **mitra** yang mengajukan
  penarikan ke ISP; ISP memproses (setujui/tolak).
- Reuse controller di `backend/src/controller/vendor/*` (scope `req.userId`). Route dipisah per domain
  di `backend/src/routes/isp/*`, bukan menumpuk di `routes/index.js`.

---

## Backend

### Struktur

```
backend/src/
├── routes/isp/payment.js                     # route /isp/payment_settings/* & /isp/withdraw/*
├── controller/vendor/settings.js             # fungsi payment settings (Tripay, biaya, metode, rekening)
├── controller/vendor/dashboardController.js  # fungsi penarikan (saldo, create, list, approve/reject)
├── models/RekeningVendor.js                  # konfigurasi pembayaran per akun (ISP & mitra)
├── models/WithdrawalRequest.js               # pengajuan penarikan mitra
└── migrations/
    ├── 20261008000005-create-withdrawal-request.cjs
    └── 20261008000006-add-tripay-merchant-code-to-rekening-vendor.cjs
```

Mount di `routes/index.js`:
```js
router.use("/isp", verifyToken, RoleIspOrMitra); // guard umum
router.use("/isp", routerIspPayment);            // route pembayaran & penarikan
```

### Endpoint (`routes/isp/payment.js`)

| Method | Path | Controller | Keterangan |
| --- | --- | --- | --- |
| GET | `/isp/payment_settings/get` | `settings.getPaymentSettings` | Data pengaturan (role-aware). |
| POST | `/isp/payment_settings/update` | `settings.updatePaymentSettings` | Simpan parsial (kunci/biaya/metode). |
| GET | `/isp/payment_settings/channels` | `settings.getTripayChannels` | Channel Tripay dikelompokkan (butuh API key valid). |
| GET | `/isp/payment_settings/bank` | `settings.getBankAccount` | Rekening penarikan. |
| POST | `/isp/payment_settings/bank` | `settings.saveBankAccount` | Simpan rekening. |
| GET | `/isp/withdraw/balance` | `dashboardController.getWithdrawBalance` | Saldo mitra (sum `Vendor.balance`). |
| GET | `/isp/withdraw_history` | `dashboardController.getWithdrawalList` | ISP: semua; mitra: miliknya. |
| POST | `/isp/withdraw` | `dashboardController.createWithdrawal` | Mitra mengajukan penarikan. |
| GET | `/isp/withdraw/pending_summary` | `dashboardController.pendingWithdrawRequestSummary` | Ringkasan pending (widget dashboard ISP). |
| PUT | `/isp/withdraw/status/:id` | `dashboardController.updateWithdrawalStatus` | ISP setujui/tolak. |

> **Nama endpoint mengikuti Wiku.** `POST /isp/withdraw`, `GET /isp/withdraw_history`,
> `GET /isp/withdraw/pending_summary` sengaja sama dengan `/vendor/*` milik Wiku. Backend ini
> merupakan **clone dari `backend_wiku`** dan semua alur mengikuti Wiku — lihat
> `backend/docs/README.md` untuk peta endpoint Wiku ↔ ISP.

> **Reuse controller vendor.** Fungsi ditambahkan ke controller vendor yang sudah ada
> (`settings.js` sudah punya modul pembayaran; `dashboardController.js` sudah punya modul penarikan),
> bukan file controller baru — agar tidak ada modul ganda yang terbengkalai. Sebelum membuat endpoint
> baru, **cek dulu `controller/vendor/*` dan `routes/vendor.js`**; biasanya cukup penyesuaian kecil.

### Data

**`RekeningVendor`** (1 per akun ISP/mitra):
- `key1` = API Key Tripay (terenkripsi), `key2` = Private Key Tripay (terenkripsi)
- `tripayMerchantCode` = Merchant Code Tripay (ISP)
- `feePolicy` = `full` | `subsidi` | `free`, `customerAdminFee` = nominal dibayar pelanggan saat `subsidi`
- `paymentMethodSelected` = JSON array kode channel Tripay
- `bank`, `accountNumber`, `name` = rekening penarikan

**`WithdrawalRequest`**:
- `userId`, `vendorId`, `amount`, `adminFee`, `bankName`, `accountNumber`, `accountName`,
  `status` (`PENDING` | `APPROVED` | `REJECTED`), `note`, `reviewedBy`, `reviewedAt`

### Alur penarikan

1. Mitra mengisi rekening (Setting → Pembayaran) lalu mengajukan penarikan dari halaman Penarikan Dana.
2. `createWithdrawal`: validasi rekening & saldo, **biaya layanan Rp 1.000** (`adminFee`), saldo
   `Vendor.balance` langsung dipotong, status `PENDING`.
3. ISP menyetujui/menolak. Jika **ditolak**, saldo otomatis dikembalikan (refund).

### Tripay

- Kredensial: API Key, Private Key, Merchant Code.
- Endpoint channel hanya butuh **API Key** (`Bearer`).
- Mode mengikuti `NODE_ENV`: `development` → sandbox (`api-sandbox`), `production` → live (`api`).
  Untuk uji lokal, gunakan API key **sandbox** yang valid.

---

## Frontend

- **Setting → Pembayaran** (`views/setting/Payment.vue`, route `setting_payment_index`):
  - ISP: form kredensial Tripay (API Key, Private Key, Merchant Code) — setelah simpan, channel
    otomatis dimuat; pilih Metode Pembayaran Aktif; atur Biaya Admin.
  - Mitra: info gateway dikelola ISP; pilih Metode Pembayaran Aktif; atur Biaya Admin; isi Rekening;
    tombol ke halaman Penarikan Dana.
- **Penarikan Dana** (`views/setting/Withdrawal.vue`, route `setting_withdrawal`):
  - Mitra: kartu saldo tersedia/tertunda, dialog Tarik Dana (ala Wiku: tarik seluruh saldo, nominal,
    rincian biaya layanan + total diterima), tabel riwayat gaya master.
  - ISP: tabel gaya master pengajuan mitra + aksi Setujui/Tolak.
- **Dashboard**:
  - ISP: widget pending penarikan + tombol "Lihat Semua" → `setting_withdrawal`.
  - Mitra: kartu Saldo + tombol "Tarik Dana" → `setting_withdrawal`.

---

## Catatan konvensi

- Sebelum membuat endpoint frontend/backend baru, **cek dulu `controller/vendor/*` dan `routes/vendor.js`**
  — biasanya sudah lengkap dan hanya perlu penyesuaian.
- Route backend dipisah per domain (`routes/isp/*`), bukan menumpuk di `index.js`.
- Semua `<select>` memakai `WSelect`; komponen UI memakai `ui/*` + Tailwind.
