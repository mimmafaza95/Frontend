export const dummyItems = [
  { id: 1, name: "ONT Huawei HG8010", sku: "ONT-HW-001", category: "ONT", unit: "unit", trackSerial: true, icon: "wifi", ready: 45, deployed: 128, withTechnician: 22, maintenance: 3, lost: 1 },
  { id: 2, name: "ONT Huawei HG8245", sku: "ONT-HW-002", category: "ONT", unit: "unit", trackSerial: true, icon: "wifi", ready: 32, deployed: 95, withTechnician: 15, maintenance: 2, lost: 0 },
  { id: 3, name: "Router Mikrotik hAP ac2", sku: "ROUT-MT-001", category: "Router", unit: "unit", trackSerial: true, icon: "router", ready: 18, deployed: 52, withTechnician: 8, maintenance: 1, lost: 0 },
  { id: 4, name: "Router TP-Link Archer C6", sku: "ROUT-TP-001", category: "Router", unit: "unit", trackSerial: true, icon: "router", ready: 25, deployed: 67, withTechnician: 10, maintenance: 0, lost: 1 },
  { id: 5, name: "Kabel FO Single Mode 1km", sku: "CBL-FO-001", category: "Kabel", unit: "meter", trackSerial: false, icon: "cable", ready: 5000, deployed: 12000, withTechnician: 800, maintenance: 0, lost: 0 },
  { id: 6, name: "Kabel UTP Cat6 100m", sku: "CBL-UTP-001", category: "Kabel", unit: "meter", trackSerial: false, icon: "cable", ready: 2000, deployed: 4500, withTechnician: 500, maintenance: 0, lost: 0 },
  { id: 7, name: "Splitter PLC 1:8", sku: "SPL-PLC-001", category: "Splitter", unit: "unit", trackSerial: true, icon: "git-branch", ready: 60, deployed: 180, withTechnician: 25, maintenance: 5, lost: 2 },
  { id: 8, name: "Splitter PLC 1:16", sku: "SPL-PLC-002", category: "Splitter", unit: "unit", trackSerial: true, icon: "git-branch", ready: 35, deployed: 95, withTechnician: 12, maintenance: 3, lost: 0 },
  { id: 9, name: "ODP Cabinet 48 Port", sku: "ODP-CAB-001", category: "ODP", unit: "unit", trackSerial: true, icon: "box", ready: 8, deployed: 22, withTechnician: 3, maintenance: 1, lost: 0 },
  { id: 10, name: "Fiber Pigtail SC/APC", sku: "AKS-FP-001", category: "Aksesoris", unit: "pcs", trackSerial: false, icon: "layers", ready: 500, deployed: 1200, withTechnician: 200, maintenance: 0, lost: 0 },
  { id: 11, name: "Media Converter Gigabit", sku: "AKS-MC-001", category: "Aksesoris", unit: "unit", trackSerial: true, icon: "hard-drive", ready: 22, deployed: 48, withTechnician: 7, maintenance: 2, lost: 1 },
  { id: 12, name: "Patch Cord SC-APC 3m", sku: "AKS-PC-001", category: "Aksesoris", unit: "pcs", trackSerial: false, icon: "zap", ready: 300, deployed: 850, withTechnician: 100, maintenance: 0, lost: 0 },
];

export const dummyTechnicianStock = [
  {
    technicianId: 1, technicianName: "Budi Santoso",
    items: [
      { id: 1, name: "ONT Huawei HG8010", qty: 5 },
      { id: 3, name: "Router Mikrotik hAP ac2", qty: 2 },
      { id: 5, name: "Kabel FO Single Mode 1km", qty: 200 },
      { id: 7, name: "Splitter PLC 1:8", qty: 3 },
    ],
  },
  {
    technicianId: 2, technicianName: "Ahmad Rizki",
    items: [
      { id: 2, name: "ONT Huawei HG8245", qty: 4 },
      { id: 4, name: "Router TP-Link Archer C6", qty: 3 },
      { id: 6, name: "Kabel UTP Cat6 100m", qty: 150 },
      { id: 8, name: "Splitter PLC 1:16", qty: 2 },
    ],
  },
  {
    technicianId: 3, technicianName: "Dedi Kurniawan",
    items: [
      { id: 1, name: "ONT Huawei HG8010", qty: 6 },
      { id: 4, name: "Router TP-Link Archer C6", qty: 2 },
      { id: 5, name: "Kabel FO Single Mode 1km", qty: 250 },
      { id: 10, name: "Fiber Pigtail SC/APC", qty: 50 },
    ],
  },
  {
    technicianId: 4, technicianName: "Rudi Hermawan",
    items: [
      { id: 2, name: "ONT Huawei HG8245", qty: 3 },
      { id: 3, name: "Router Mikrotik hAP ac2", qty: 1 },
      { id: 9, name: "ODP Cabinet 48 Port", qty: 2 },
      { id: 11, name: "Media Converter Gigabit", qty: 3 },
    ],
  },
  {
    technicianId: 5, technicianName: "Fajar Nugraha",
    items: [
      { id: 1, name: "ONT Huawei HG8010", qty: 4 },
      { id: 7, name: "Splitter PLC 1:8", qty: 5 },
      { id: 12, name: "Patch Cord SC-APC 3m", qty: 30 },
      { id: 10, name: "Fiber Pigtail SC/APC", qty: 40 },
    ],
  },
];

export const dummyMutations = [
  { id: 1, type: "stock_in", itemName: "ONT Huawei HG8010", serialNumber: "HW-2101-001", from: "Supplier PT ABC", to: "Gudang Pusat", quantity: 20, date: "2026-06-05 09:30" },
  { id: 2, type: "transfer", itemName: "ONT Huawei HG8010", serialNumber: "HW-2101-002", from: "Gudang Pusat", to: "Teknisi Budi Santoso", quantity: 1, date: "2026-06-05 10:15" },
  { id: 3, type: "deploy", itemName: "ONT Huawei HG8010", serialNumber: "HW-2101-003", from: "Teknisi Budi Santoso", to: "Plgn: Ahmad Fauzi", quantity: 1, date: "2026-06-05 14:00" },
  { id: 4, type: "return", itemName: "Router TP-Link Archer C6", serialNumber: "TP-5432-001", from: "Teknisi Dedi Kurniawan", to: "Gudang Pusat", quantity: 1, date: "2026-06-04 16:45" },
  { id: 5, type: "stock_in", itemName: "Kabel FO Single Mode 1km", from: "Supplier PT FOX", to: "Gudang Pusat", quantity: 1000, date: "2026-06-04 11:00" },
  { id: 6, type: "transfer", itemName: "Splitter PLC 1:8", serialNumber: "PLC-001-123", from: "Gudang Pusat", to: "Teknisi Rudi Hermawan", quantity: 2, date: "2026-06-03 13:30" },
  { id: 7, type: "deploy", itemName: "ONT Huawei HG8245", serialNumber: "HW-8245-015", from: "Teknisi Ahmad Rizki", to: "Plgn: Siti Nurhaliza", quantity: 1, date: "2026-06-03 15:20" },
  { id: 8, type: "stock_in", itemName: "Router Mikrotik hAP ac2", from: "Supplier PT Mikrotik Indo", to: "Gudang Pusat", quantity: 10, date: "2026-06-02 08:00" },
  { id: 9, type: "transfer", itemName: "Media Converter Gigabit", serialNumber: "MC-789-001", from: "Gudang Pusat", to: "Teknisi Dedi Kurniawan", quantity: 1, date: "2026-06-02 10:00" },
  { id: 10, type: "deploy", itemName: "ODP Cabinet 48 Port", serialNumber: "ODP-48-022", from: "Gudang Pusat", to: "Lokasi: Perumahan Grand Residence", quantity: 1, date: "2026-06-01 09:00" },
  { id: 11, type: "return", itemName: "ONT Huawei HG8010", serialNumber: "HW-2101-010", from: "Plgn: Budi Santoso (pindah)", to: "Gudang Pusat", quantity: 1, date: "2026-05-30 11:00" },
  { id: 12, type: "stock_in", itemName: "Fiber Pigtail SC/APC", from: "Supplier PT Optik Jaya", to: "Gudang Pusat", quantity: 500, date: "2026-05-28 14:00" },
];

export const dummyCustomers = [
  { id: 1, name: "Ahmad Fauzi", noPelanggan: "PLG-001" },
  { id: 2, name: "Siti Nurhaliza", noPelanggan: "PLG-002" },
  { id: 3, name: "Budi Santoso", noPelanggan: "PLG-003" },
  { id: 4, name: "Dewi Lestari", noPelanggan: "PLG-004" },
  { id: 5, name: "Rudi Hartono", noPelanggan: "PLG-005" },
  { id: 6, name: "Fitriani", noPelanggan: "PLG-006" },
  { id: 7, name: "Hendra Gunawan", noPelanggan: "PLG-007" },
  { id: 8, name: "Rina Marlina", noPelanggan: "PLG-008" },
];

export const dummySummary = {
  ready: 6045,
  deployed: 19237,
  withTechnician: 1704,
  maintenance: 17,
  lost: 5,
};

export const dummyStockUnits = [
  // Ready
  { id: 101, itemId: 1, itemName: "ONT Huawei HG8010", serialNumber: "HW-2101-050", itemCategory: "ONT", status: "ready", condition: "new", location: "Gudang Pusat", buyPrice: 250000 },
  { id: 102, itemId: 1, itemName: "ONT Huawei HG8010", serialNumber: "HW-2101-051", itemCategory: "ONT", status: "ready", condition: "new", location: "Gudang Pusat", buyPrice: 250000 },
  { id: 103, itemId: 1, itemName: "ONT Huawei HG8010", serialNumber: "HW-2101-052", itemCategory: "ONT", status: "ready", condition: "new", location: "Gudang Pusat", buyPrice: 250000 },
  { id: 104, itemId: 2, itemName: "ONT Huawei HG8245", serialNumber: "HW-8245-030", itemCategory: "ONT", status: "ready", condition: "new", location: "Gudang Pusat", buyPrice: 350000 },
  { id: 105, itemId: 2, itemName: "ONT Huawei HG8245", serialNumber: "HW-8245-031", itemCategory: "ONT", status: "ready", condition: "new", location: "Gudang Pusat", buyPrice: 350000 },
  { id: 106, itemId: 3, itemName: "Router Mikrotik hAP ac2", serialNumber: "MT-HAP-022", itemCategory: "Router", status: "ready", condition: "new", location: "Gudang Pusat", buyPrice: 850000 },
  { id: 107, itemId: 4, itemName: "Router TP-Link Archer C6", serialNumber: "TP-ARC-018", itemCategory: "Router", status: "ready", condition: "new", location: "Gudang Pusat", buyPrice: 450000 },
  { id: 108, itemId: 7, itemName: "Splitter PLC 1:8", serialNumber: "PLC-008-056", itemCategory: "Splitter", status: "ready", condition: "new", location: "Gudang Pusat", buyPrice: 75000 },
  // With Technician
  { id: 201, itemId: 1, itemName: "ONT Huawei HG8010", serialNumber: "HW-2101-030", itemCategory: "ONT", status: "with_technician", condition: "new", location: "Teknisi: Budi Santoso", withTechnicianId: 1, withTechnicianName: "Budi Santoso" },
  { id: 202, itemId: 1, itemName: "ONT Huawei HG8010", serialNumber: "HW-2101-031", itemCategory: "ONT", status: "with_technician", condition: "new", location: "Teknisi: Budi Santoso", withTechnicianId: 1, withTechnicianName: "Budi Santoso" },
  { id: 203, itemId: 2, itemName: "ONT Huawei HG8245", serialNumber: "HW-8245-020", itemCategory: "ONT", status: "with_technician", condition: "new", location: "Teknisi: Ahmad Rizki", withTechnicianId: 2, withTechnicianName: "Ahmad Rizki" },
  { id: 204, itemId: 3, itemName: "Router Mikrotik hAP ac2", serialNumber: "MT-HAP-015", itemCategory: "Router", status: "with_technician", condition: "new", location: "Teknisi: Budi Santoso", withTechnicianId: 1, withTechnicianName: "Budi Santoso" },
  { id: 205, itemId: 4, itemName: "Router TP-Link Archer C6", serialNumber: "TP-ARC-012", itemCategory: "Router", status: "with_technician", condition: "new", location: "Teknisi: Dedi Kurniawan", withTechnicianId: 3, withTechnicianName: "Dedi Kurniawan" },
  { id: 206, itemId: 7, itemName: "Splitter PLC 1:8", serialNumber: "PLC-008-045", itemCategory: "Splitter", status: "with_technician", condition: "new", location: "Teknisi: Rudi Hermawan", withTechnicianId: 4, withTechnicianName: "Rudi Hermawan" },
  { id: 207, itemId: 11, itemName: "Media Converter Gigabit", serialNumber: "MC-789-005", itemCategory: "Aksesoris", status: "with_technician", condition: "new", location: "Teknisi: Fajar Nugraha", withTechnicianId: 5, withTechnicianName: "Fajar Nugraha" },
  // Deployed
  { id: 301, itemId: 1, itemName: "ONT Huawei HG8010", serialNumber: "HW-2101-001", itemCategory: "ONT", status: "deployed", condition: "good", location: "Plgn: Ahmad Fauzi", deployedTo: "Ahmad Fauzi", deployedAt: "2026-06-01" },
  { id: 302, itemId: 1, itemName: "ONT Huawei HG8010", serialNumber: "HW-2101-002", itemCategory: "ONT", status: "deployed", condition: "good", location: "Plgn: Siti Nurhaliza", deployedTo: "Siti Nurhaliza", deployedAt: "2026-05-28" },
  { id: 303, itemId: 1, itemName: "ONT Huawei HG8010", serialNumber: "HW-2101-003", itemCategory: "ONT", status: "deployed", condition: "good", location: "Plgn: Budi Santoso", deployedTo: "Budi Santoso", deployedAt: "2026-05-25" },
  { id: 304, itemId: 2, itemName: "ONT Huawei HG8245", serialNumber: "HW-8245-010", itemCategory: "ONT", status: "deployed", condition: "good", location: "Plgn: Dewi Lestari", deployedTo: "Dewi Lestari", deployedAt: "2026-06-02" },
  { id: 305, itemId: 3, itemName: "Router Mikrotik hAP ac2", serialNumber: "MT-HAP-008", itemCategory: "Router", status: "deployed", condition: "good", location: "Plgn: Rudi Hartono", deployedTo: "Rudi Hartono", deployedAt: "2026-05-20" },
  { id: 306, itemId: 4, itemName: "Router TP-Link Archer C6", serialNumber: "TP-ARC-005", itemCategory: "Router", status: "deployed", condition: "good", location: "Plgn: Fitriani", deployedTo: "Fitriani", deployedAt: "2026-05-15" },
  { id: 307, itemId: 9, itemName: "ODP Cabinet 48 Port", serialNumber: "ODP-48-022", itemCategory: "ODP", status: "deployed", condition: "good", location: "Perumahan Grand Residence", deployedAt: "2026-06-01" },
  // Maintenance
  { id: 401, itemId: 1, itemName: "ONT Huawei HG8010", serialNumber: "HW-2101-010", itemCategory: "ONT", status: "maintenance", condition: "damaged", location: "Service Center", notes: "Tidak bisa nyala" },
  { id: 402, itemId: 1, itemName: "ONT Huawei HG8010", serialNumber: "HW-2101-011", itemCategory: "ONT", status: "maintenance", condition: "damaged", location: "Service Center", notes: "Port rusak" },
  { id: 403, itemId: 7, itemName: "Splitter PLC 1:8", serialNumber: "PLC-008-032", itemCategory: "Splitter", status: "maintenance", condition: "damaged", location: "Service Center", notes: "Redaman tinggi" },
  { id: 404, itemId: 11, itemName: "Media Converter Gigabit", serialNumber: "MC-789-002", itemCategory: "Aksesoris", status: "maintenance", condition: "damaged", location: "Service Center", notes: "Port ethernet mati" },
  // Lost
  { id: 501, itemId: 1, itemName: "ONT Huawei HG8010", serialNumber: "HW-2101-099", itemCategory: "ONT", status: "lost", condition: "unknown", location: "-", notes: "Hilang saat instalasi" },
  { id: 502, itemId: 4, itemName: "Router TP-Link Archer C6", serialNumber: "TP-ARC-099", itemCategory: "Router", status: "lost", condition: "unknown", location: "-", notes: "Tidak dikembalikan" },
];

export const dummyMessageTemplates = [
  {
    id: 1, name: "Tagihan Bulanan WA", type: "PENDING", channel: "whatsapp",
    content: "Halo [nama_pelanggan] 👋\n\nTagihan internet Anda untuk bulan ini:\n\n📋 ID: [id_pelanggan]\n📦 Paket: [paket]\n💰 Total: Rp [total]\n📅 Jatuh Tempo: [jatuh_tempo]\n\nSilakan lakukan pembayaran melalui link berikut:\n🔗 [payment_link]\n\nTerima kasih!\n- [company_name]",
    description: "Notifikasi tagihan via WhatsApp",
    isDefault: true, isActive: true, updatedAt: "2026-06-05T10:00:00Z"
  },
  {
    id: 2, name: "Tagihan Bulanan Email", type: "PENDING", channel: "email",
    subject: "Tagihan Internet [company_name] - [id_pelanggan]",
    content: "Kepada Yth. [nama_pelanggan]\n\nBerikut adalah rincian tagihan internet Anda:\n\nID Pelanggan: [id_pelanggan]\nPaket: [paket]\nPeriode: [tanggal_tagihan]\nTotal Tagihan: Rp [total]\nJatuh Tempo: [jatuh_tempo]\n\nStatus Pembayaran: [status_pembayaran]\n\nSilakan melakukan pembayaran melalui:\n[payment_link]\n\nAtau transfer ke rekening:\n[company_bank]\n\nHormat kami,\n[company_name]",
    description: "Notifikasi tagihan via Email",
    isDefault: true, isActive: true, updatedAt: "2026-06-05T10:00:00Z"
  },
  {
    id: 3, name: "Pembayaran Sukses WA", type: "SUCCESS", channel: "whatsapp",
    content: "Halo [nama_pelanggan] ✅\n\nPembayaran tagihan internet Anda sebesar Rp [total] telah kami terima.\n\n📋 Invoice: [invoice_id]\n📅 Tanggal: [tanggal_tagihan]\n\nTerima kasih telah melakukan pembayaran tepat waktu!\n- [company_name]",
    description: "Notifikasi pembayaran sukses WA",
    isDefault: true, isActive: true, updatedAt: "2026-06-04T14:00:00Z"
  },
  {
    id: 4, name: "Pembayaran Sukses Email", type: "SUCCESS", channel: "email",
    subject: "Konfirmasi Pembayaran - [invoice_id]",
    content: "Kepada Yth. [nama_pelanggan]\n\nKami konfirmasi bahwa pembayaran tagihan internet Anda telah kami terima.\n\nDetail Pembayaran:\n- Invoice: [invoice_id]\n- Total: Rp [total]\n- Tanggal: [tanggal_tagihan]\n- Status: LUNAS\n\nTerima kasih telah menggunakan layanan [company_name].\n\nHormat kami,\n[company_name]",
    description: "Notifikasi pembayaran sukses via Email",
    isDefault: true, isActive: true, updatedAt: "2026-06-04T14:00:00Z"
  },
  {
    id: 5, name: "Pengingat Jatuh Tempo WA", type: "PENDING", channel: "whatsapp",
    content: "Halo [nama_pelanggan] ⏰\n\nIni adalah pengingat bahwa tagihan internet Anda akan jatuh tempo dalam 3 hari.\n\n💳 Total: Rp [total]\n📅 Jatuh Tempo: [jatuh_tempo]\n\nSegera lakukan pembayaran untuk menghindari pemutusan layanan.\n\n🔗 [payment_link]",
    description: "Pengingat H-3 jatuh tempo via WA",
    isDefault: false, isActive: true, updatedAt: "2026-06-03T09:00:00Z"
  },
  {
    id: 6, name: "Tagihan Dibatalkan WA", type: "CANCEL", channel: "whatsapp",
    content: "Halo [nama_pelanggan]\n\nTagihan internet Anda dengan ID [invoice_id] sebesar Rp [total] telah dibatalkan.\n\nJika ada pertanyaan, silakan hubungi:\n📞 [company_whatsapp]\n📧 [company_email]",
    description: "Notifikasi pembatalan tagihan via WA",
    isDefault: true, isActive: true, updatedAt: "2026-06-02T11:00:00Z"
  },
  {
    id: 7, name: "Custom Promo WA", type: "CUSTOM", channel: "whatsapp",
    content: "Halo [nama_pelanggan] 🎉\n\nDapatkan promo spesial dari [company_name]!\n\n🚀 [promo_title]\n💨 Kecepatan: [kecepatan]\n💰 Harga spesial: Rp [harga_promo]\n\nPromo terbatas! Hubungi kami sekarang:\n📞 [company_whatsapp]",
    description: "Template promo untuk WhatsApp",
    isDefault: false, isActive: true, updatedAt: "2026-06-01T08:00:00Z"
  },
];

export const dummyCustomPages = [
  {
    id: 1, name: "Monitoring Jaringan", slug: "monitoring-jaringan", icon: "activity", color: "#06b6d4",
    blocks: [
      { id: 101, type: "notes", order: 0, data: { content: "**Catatan:**\n- Cek uptime router setiap pagi\n- Backup config tiap minggu\n- Pastikan ODP tidak redaman tinggi" } },
      { id: 102, type: "stat", order: 1, data: { title: "Pelanggan Aktif Hari Ini", value: 128, icon: "users", color: "#769cfb" } },
      { id: 103, type: "stat", order: 2, data: { title: "Gangguan Open", value: 3, icon: "alert-triangle", color: "#ef4444" } },
      {
        id: 104, type: "link", order: 3,
        data: {
          links: [
            { label: "Dashboard Mikrotik", url: "/router/config", icon: "router", color: "#f59e0b" },
            { label: "Radius Server", url: "/radius", icon: "server", color: "#10b981" },
            { label: "ACS Device", url: "/device_acs", icon: "cog", color: "#6366f1" },
          ],
        },
      },
      { id: 105, type: "embed", order: 4, data: { url: "https://status.example.com", title: "Service Status", height: 400 } },
      { id: 106, type: "list", order: 5, data: { title: "ODP Bermasalah", headers: ["ODP", "Port", "Status"], rows: [["ODP-01", "Port 3", "Redaman"], ["ODP-04", "Port 7", "Redaman"], ["ODP-12", "Port 2", "Offline"]] } },
    ],
  },
  {
    id: 2, name: "Target Bulanan", slug: "target-bulanan", icon: "target", color: "#22c55e",
    blocks: [
      { id: 201, type: "stat", order: 0, data: { title: "Target Pelanggan Baru", value: "50 / 120", icon: "user-plus", color: "#22c55e" } },
      { id: 202, type: "stat", order: 1, data: { title: "Pendapatan Bulan Ini", value: "Rp 45jt", icon: "credit-card", color: "#f59e0b" } },
      {
        id: 203, type: "notes", order: 2,
        data: { content: "**Target Minggu Ini:**\n- [ ] Pasang 15 pelanggan baru\n- [ ] Survey 20 lokasi baru\n- [ ] Follow up 10 calon pelanggan\n- [ ] Maintenance ODP rusak" },
      },
      {
        id: 204, type: "link", order: 3,
        data: {
          links: [
            { label: "Data Pelanggan", url: "/customer", icon: "user", color: "#769cfb" },
            { label: "Input Transaksi", url: "/transaction", icon: "credit-card", color: "#22c55e" },
          ],
        },
      },
    ],
  },
];

