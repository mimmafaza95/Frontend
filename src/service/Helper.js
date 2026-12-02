import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import "dayjs/locale/id";
import { jsPDF } from "jspdf";

dayjs.extend(relativeTime);
dayjs.locale("id");

export function toInisialName(name) {
  if (!name) return "";
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function formatCurrency(value) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(value || 0);
}

export function diffForHumans(date) {
  return dayjs(date).fromNow();
}

export function formatDate(date, format = "DD MMM YYYY") {
  return dayjs(date).format(format);
}

export function normalizeNotifRoute(route) {
  if (!route) return null;
  let path = String(route);
  if (path.startsWith("/vendor/task/")) path = path.replace("/vendor/task/", "/task/");
  // Route notifikasi pembayaran lama → detail invoice
  const histMatch = path.match(/^\/vendor\/history_payment\/(.+)$/);
  if (histMatch) return `/transaction/invoice/${histMatch[1]}`;
  // Route notifikasi penarikan lama → halaman penarikan dana
  if (path.startsWith("/vendor/withdraw")) return "/setting/withdrawal";
  return path;
}

export function copyText(text) {
  if (!text) return Promise.resolve();
  return navigator.clipboard.writeText(text);
}

const DEFAULT_INVOICE_CONFIG = {
  showMemberName: true,
  showMemberId: true,
  showAddress: true,
  showMemberWa: false,
  showMemberEmail: true,
  showMemberRegion: false,
  showMemberOdp: false,
  showInvoiceId: true,
  showPaymentDate: true,
  showBillingDate: true,
  showPaymentMethod: true,
  showApprovedBy: false,
  showBillingAmount: true,
  showTax: true,
  showUniqueCode: true,
  showServiceFee: true,
  showPeriod: true,
  showStatus: true,
  showPackage: true,
  showDiscount: true,
};

function formatFullDate(value) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function rupiah(value) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(parseFloat(value || 0));
}

function parseStatusLabel(status) {
  switch (status) {
    case "SUCCESS": return "Berhasil";
    case "PENDING": return "Pending";
    case "FAILED": return "Gagal";
    case "CANCEL": return "Dibatalkan";
    case "PARTIAL": return "Partial";
    default: return status || "-";
  }
}

function splitAdminUnique(data) {
  const method = data.paymentMethod || "";
  let displayAdmin = parseFloat(data.adminFee || 0);
  let displayUnique = parseFloat(data.uniqueCode || 0);
  if (method.startsWith("MANUAL_")) {
    if (displayUnique > 0 && Math.round(displayAdmin) === Math.round(displayUnique)) {
      displayAdmin = 0;
    } else if (!(displayUnique > 0) && displayAdmin > 0 && displayAdmin < 1000) {
      displayUnique = displayAdmin;
      displayAdmin = 0;
    }
  }
  return { displayAdmin, displayUnique };
}

function invoiceDetailRows(data, config) {
  const rows = [];
  if (config.showMemberName) rows.push(["Nama Pelanggan", data.name || "-"]);
  if (config.showMemberId) rows.push(["ID Pelanggan", data.member?.customerCode || "-"]);
  if (config.showAddress) rows.push(["Alamat", data.member?.address || "-"]);
  if (config.showMemberWa) rows.push(["WhatsApp", data.member?.whatsappNo || "-"]);
  if (config.showMemberEmail) rows.push(["Email", data.member?.user?.email || "-"]);
  if (config.showMemberRegion) rows.push(["Wilayah", data.member?.vendorRegion?.name || "-"]);
  if (config.showMemberOdp) rows.push(["Nama ODP", data.member?.vendor_odp?.name || "-"]);
  if (config.showPackage && data.member?.vendor_package?.name) rows.push(["Paket", data.member.vendor_package.name]);
  if (config.showPaymentMethod) rows.push(["Metode Bayar", data.paymentMethod || "-"]);
  if (config.showApprovedBy && (data.approveByUser?.name || data.approveBy)) rows.push(["Petugas", data.approveByUser?.name || data.approveBy]);
  if (config.showBillingAmount) rows.push(["Tagihan Pokok", rupiah(data.amount)]);
  if (config.showDiscount && data.discount_master) {
    const dm = data.discount_master;
    const val = dm.discountType === "percentage" ? `${dm.discountValue}%` : rupiah(dm.discountValue);
    rows.push([`Diskon${dm.name ? " (" + dm.name + ")" : ""}`, `-${val}`]);
  }
  if (data?.history_payment_details?.length && config.showTax) {
    data.history_payment_details.forEach((item) => {
      if (item?.showInvoice !== false && !String(item.title || "").toLowerCase().includes("diskon")) {
        rows.push([item.title, rupiah(item.amount)]);
      }
    });
  }
  const { displayAdmin, displayUnique } = splitAdminUnique(data);
  if (displayAdmin > 0 && config.showServiceFee) rows.push(["Biaya Admin", rupiah(displayAdmin)]);
  if (displayUnique > 0 && config.showUniqueCode) rows.push(["Kode Unik", rupiah(displayUnique)]);
  return rows;
}

export async function urlToDataUrl(url) {
  if (!url || typeof url !== "string") return null;
  if (url.startsWith("data:")) return url;
  try {
    const base = import.meta.env.VITE_APP_BASE_URL;
    const res = await fetch(`${base}/proxy-image?url=${encodeURIComponent(url)}`);
    const json = await res.json();
    if (json?.success && json.data?.startsWith("data:")) return json.data;
  } catch {}
  try {
    const r = await fetch(url);
    const b = await r.blob();
    return await new Promise((resolve) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result);
      fr.readAsDataURL(b);
    });
  } catch {
    return null;
  }
}

export async function generateInvoice(dataArray, dataUser, options = {}) {
  const config = { ...DEFAULT_INVOICE_CONFIG, ...(options.config || {}) };
  const billingConfig = options.billingConfig || {};
  const pageWidth = 80;
  const maxWidth = pageWidth - 12;
  const list = Array.isArray(dataArray) ? dataArray : [dataArray];

  const { displayAdmin, displayUnique } = splitAdminUnique(list[0] || {});

  let logoData = null;
  let logoHeight = 0;
  if (options.logo !== false && dataUser?.vendorLogo) {
    logoData = await urlToDataUrl(dataUser.vendorLogo);
    if (logoData) {
      const dims = await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 });
        img.onerror = () => resolve({ w: 1, h: 1 });
        img.src = logoData;
      });
      const maxLogo = 22;
      logoHeight = dims.h * Math.min(maxLogo / dims.w, maxLogo / dims.h);
    }
  }

  const calcHeight = (data) => {
    const tmp = new jsPDF({ unit: "mm", format: [pageWidth, 1000] });
    tmp.setFontSize(8);
    let h = 8; // posisi awal y
    if (logoData) h += logoHeight + 6;
    h += 6 + 8 + 8; // nama vendor + tanggal + judul
    if (config.showInvoiceId) h += 5;
    if (config.showPaymentDate && data.approveDate) h += 5;
    if (config.showBillingDate && data.member?.billingDate) h += 5;
    h += 6; // garis pemisah
    invoiceDetailRows(data, config).forEach(([, v]) => {
      h += tmp.splitTextToSize(String(v), 40).length * 4 + 5;
    });
    if (config.showPeriod) h += 8;
    if (config.showStatus) h += 5;
    h += 5 + 8; // total + spasi
    const note = billingConfig.invoiceNote;
    const footer = billingConfig.invoiceFooter;
    if (note || footer) {
      if (note) h += tmp.splitTextToSize(note, maxWidth).length * 3.5 + 4;
      if (footer) h += tmp.splitTextToSize(footer, maxWidth).length * 3.5;
    } else {
      h += 2 + 4 + 4 + 6;
    }
    h += 25; // buffer bawah agar footer tidak terpotong
    return Math.max(120, h);
  };

  let maxPageHeight = 120;
  list.forEach((data) => {
    maxPageHeight = Math.max(maxPageHeight, calcHeight(data));
  });

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: [pageWidth, maxPageHeight] });
  const widthPage = doc.internal.pageSize.getWidth();
  const centerX = widthPage / 2;

  for (let i = 0; i < list.length; i++) {
    const data = list[i];
    if (i > 0) doc.addPage([pageWidth, calcHeight(data)]);

    let y = 8;

    if (logoData) {
      try {
        const dims = await new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 });
          img.onerror = () => resolve({ w: 1, h: 1 });
          img.src = logoData;
        });
        const maxLogo = 22;
        const scale = Math.min(maxLogo / dims.w, maxLogo / dims.h);
        const lw = dims.w * scale;
        const lh = dims.h * scale;
        const fmt = logoData.startsWith("data:image/jpeg") || logoData.startsWith("data:image/jpg") ? "JPEG" : "PNG";
        doc.addImage(logoData, fmt, centerX - lw / 2, y, lw, lh, undefined, "FAST");
        y += lh + 6;
      } catch {}
    }

    // Vendor name
    doc.setFont("courier", "bold");
    doc.setTextColor(0);
    let fontSize = 15;
    doc.setFontSize(fontSize);
    const vendorName = dataUser?.name || dataUser?.user?.name || "Nama Perusahaan";
    while (doc.getTextWidth(vendorName) > maxWidth && fontSize > 8) {
      fontSize -= 1;
      doc.setFontSize(fontSize);
    }
    doc.text(vendorName, centerX, y, { align: "center" });
    y += 6;

    doc.setFont("courier", "normal");
    doc.setTextColor(0);
    doc.setFontSize(8);
    doc.text(formatFullDate(new Date()), centerX, y, { align: "center" });
    y += 8;

    doc.setFont("courier", "bold");
    doc.setFontSize(10);
    doc.text((billingConfig.invoiceTitle || "INVOICE").toUpperCase(), centerX, y, { align: "center" });
    y += 8;

    if (config.showInvoiceId) {
      doc.setFont("courier", "bold");
      doc.text("Invoice :", 5, y, { align: "left" });
      doc.text(String(data.invoiceId || "-"), widthPage - 5, y, { align: "right" });
      doc.setFont("courier", "normal");
      y += 5;
    }
    if (config.showPaymentDate && data.approveDate) {
      doc.text("Tgl Bayar :", 5, y, { align: "left" });
      doc.text(formatFullDate(data.approveDate), widthPage - 5, y, { align: "right" });
      y += 5;
    }
    if (config.showBillingDate && data.member?.billingDate) {
      doc.text("Tgl Tagih :", 5, y, { align: "left" });
      doc.text(`Tgl ${data.member.billingDate} tiap bulan`, widthPage - 5, y, { align: "right" });
      y += 5;
    }

    doc.setLineWidth(0.1);
    doc.line(5, y, widthPage - 5, y);
    y += 6;

    invoiceDetailRows(data, config).forEach(([label, value]) => {
      doc.setFont("courier", "normal");
      doc.text(`${label} :`, 5, y);
      const lines = doc.splitTextToSize(String(value), 40);
      lines.forEach((line, idx) => doc.text(line, widthPage - 5, y + idx * 4, { align: "right" }));
      y += lines.length * 4 + 5;
    });

    if (config.showPeriod) {
      doc.setFont("courier", "normal");
      doc.text("Periode Tagihan :", 5, y);
      const period = `${data.lasmMonthYearView ? data.lasmMonthYearView + " - " : ""}${data.monthYearView || data.monthYear || "-"}`;
      doc.text(period, widthPage - 5, y, { align: "right" });
      y += 8;
    }
    if (config.showStatus) {
      doc.text("Status Pembayaran :", 5, y);
      doc.text(parseStatusLabel(data.status), widthPage - 5, y, { align: "right" });
      y += 5;
    }

    doc.setLineWidth(0.1);
    doc.line(5, y, widthPage - 5, y);
    y += 5;

    doc.setFont("courier", "bold");
    doc.text("Total :", 5, y);
    doc.text(rupiah(parseFloat(data.totalAmount || data.amount || 0) + displayAdmin + displayUnique), widthPage - 5, y, { align: "right" });
    doc.setFont("courier", "normal");
    y += 8;

    const note = billingConfig.invoiceNote;
    const footer = billingConfig.invoiceFooter;
    if (note || footer) {
      if (note) {
        doc.setFont("courier", "italic");
        doc.setFontSize(7);
        doc.setTextColor(68);
        const wrapped = doc.splitTextToSize(note, maxWidth);
        doc.text(wrapped, centerX, y, { align: "center" });
        y += wrapped.length * 3.5 + 4;
      }
      if (footer) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7);
        doc.setTextColor(108);
        const wrapped = doc.splitTextToSize(footer, maxWidth);
        doc.text(wrapped, centerX, y, { align: "center" });
        y += wrapped.length * 3.5;
      }
    } else {
      doc.setFont("helvetica", "normal");
      doc.setTextColor(108);
      doc.setFontSize(8);
      y += 2;
      doc.text("----------------- Layanan Pelanggan -----------------", centerX, y, { align: "center" });
      y += 4;
      doc.text("Informasi lebih lanjut, Hubungi kami :", centerX, y, { align: "center" });
      y += 4;
      doc.text("Whatsapp : " + (dataUser?.whatsappNo || "-"), centerX, y, { align: "center" });
      y += 6;
    }
  }

  const pdfBlob = doc.output("blob");
  const url = URL.createObjectURL(pdfBlob);
  window.open(url, "_blank");
}
