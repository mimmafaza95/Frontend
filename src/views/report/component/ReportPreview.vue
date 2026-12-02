<script setup>
import { computed } from "vue";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import { useAuthStore } from "@/store/auth";
import { useBrandingStore } from "@/store/branding";
import { formatCurrency, formatDate, urlToDataUrl } from "@/service/Helper";
import WButton from "@/components/ui/WButton.vue";
import WikuIcon from "@/components/WikuIcon.vue";

const props = defineProps({
  reportData: { type: Array, default: () => [] },
  reportType: { type: String, default: "" },
  formReport: { type: Object, default: () => ({}) },
  ownerName: { type: String, default: "" },
});

const auth = useAuthStore();
const branding = useBrandingStore();
if (!branding.loaded) branding.fetchPublic();

const meta = computed(() => {
  const map = {
    profit_loss: { title: "LAPORAN LABA / RUGI", badge: "LAPORAN KEUANGAN" },
    cash_flow: { title: "LAPORAN ARUS KAS", badge: "LAPORAN KEUANGAN" },
    cash_bank_mutation: { title: "LAPORAN MUTASI KAS & BANK", badge: "LAPORAN KEUANGAN" },
    balance_sheet: { title: "LAPORAN NERACA", badge: "LAPORAN KEUANGAN" },
  };
  return map[props.reportType] || { title: "LAPORAN KEUANGAN", badge: "LAPORAN" };
});

const companyName = computed(() => (branding.publicName || auth.user?.name || auth.user?.user?.name || "Perusahaan").replace(/\s+/g, " ").trim());
const companyAddress = computed(() => (branding.publicAddress || auth.user?.address || "").split(/\n+/).filter(Boolean).join(", "));
const companyPhone = computed(() => branding.publicWhatsapp || auth.user?.whatsappNo || auth.user?.phone || "");
const companyLogo = computed(() => branding.publicLogo || auth.user?.vendorLogo || auth.user?.company_information?.vendorLogo || "");

const isMutation = computed(() => props.reportType === "cash_bank_mutation");
const showCode = computed(() => ["profit_loss", "balance_sheet"].includes(props.reportType));

function fmtDate(v) {
  if (!v) return "-";
  return formatDate(v, "DD MMMM YYYY");
}

const periodText = computed(() => {
  if (props.reportType === "balance_sheet") {
    return `Per Tanggal: ${fmtDate(props.formReport.endDate)}`;
  }
  return `Periode: ${fmtDate(props.formReport.startDate)} - ${fmtDate(props.formReport.endDate)}`;
});

const periodShortText = computed(() => {
  if (props.reportType === "balance_sheet") return fmtDate(props.formReport.endDate);
  return `${fmtDate(props.formReport.startDate)} - ${fmtDate(props.formReport.endDate)}`;
});

const mutationSummary = computed(() => {
  if (!isMutation.value) return null;
  const totalRow = props.reportData.find((r) => r.isTotal);
  return totalRow || null;
});

function rowClass(r) {
  return {
    "bg-gray-50 dark:bg-white/[0.04]": r.isHeader,
    "font-bold": r.isBold || r.isHeader,
    "bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300": r.isBalanceVerify,
  };
}

function fmtAmount(r) {
  if (r.amount === undefined || r.amount === null || r.amount === "") return "";
  return formatCurrency(r.amount);
}

// ===== PDF =====
const NAVY = [45, 35, 140];
const NAVY_DARK = [30, 24, 100];
const INDIGO_ACCENT = [67, 56, 202];
const LAVENDER = [240, 242, 255];
const LAVENDER_HDR = [224, 231, 255];
const TEXT_DARK = [30, 41, 59];
const TEXT_GRAY = [100, 116, 139];
const BORDER_CLR = [226, 232, 240];

function companyInitials() {
  return (companyName.value || "PS")
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function drawBanner(doc, isTop) {
  const pw = doc.internal.pageSize.width;
  const ph = doc.internal.pageSize.height;
  const h1 = 18;
  const h2 = 12;
  if (isTop) {
    doc.setFillColor(...NAVY_DARK);
    doc.triangle(0, 0, pw, 0, 0, h1, "F");
    doc.setFillColor(...INDIGO_ACCENT);
    doc.triangle(pw * 0.45, 0, pw, 0, pw, h2, "F");
  } else {
    doc.setFillColor(...NAVY_DARK);
    doc.triangle(0, ph, pw, ph, 0, ph - h1, "F");
    doc.setFillColor(...INDIGO_ACCENT);
    doc.triangle(0, ph, pw * 0.55, ph, 0, ph - h2, "F");
  }
}

async function printPdf() {
  const doc = new jsPDF();
  const pw = doc.internal.pageSize.width;
  const ph = doc.internal.pageSize.height;
  const margin = 15;
  let y = 30;

  // Logo perusahaan (kiri kop), fallback inisial
  let logoDrawn = false;
  const logoBox = 12;
  if (companyLogo.value) {
    const dataUrl = await urlToDataUrl(companyLogo.value);
    if (dataUrl) {
      try {
        const circleUrl = await new Promise((resolve) => {
          const img = new Image();
          img.onload = () => {
            const px = 240;
            const c = document.createElement("canvas");
            c.width = px;
            c.height = px;
            const ctx = c.getContext("2d");
            ctx.beginPath();
            ctx.arc(px / 2, px / 2, px / 2, 0, Math.PI * 2);
            ctx.closePath();
            ctx.clip();
            const scale = Math.max(px / img.width, px / img.height);
            const w = img.width * scale;
            const h = img.height * scale;
            ctx.drawImage(img, (px - w) / 2, (px - h) / 2, w, h);
            resolve(c.toDataURL("image/png"));
          };
          img.onerror = () => resolve(null);
          img.src = dataUrl;
        });
        if (circleUrl) {
          const cx = margin + logoBox / 2;
          const cy = y - 1;
          doc.addImage(circleUrl, "PNG", cx - logoBox / 2, cy - logoBox / 2, logoBox, logoBox);
          doc.setDrawColor(...BORDER_CLR);
          doc.setLineWidth(0.3);
          doc.circle(cx, cy, logoBox / 2, "S");
          logoDrawn = true;
        }
      } catch {}
    }
  }
  if (!logoDrawn) {
    doc.setFillColor(...NAVY);
    doc.circle(margin + 5.5, y - 1, 5.5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(companyInitials(), margin + 5.5, y + 2.2, { align: "center" });
  }

  const infoX = margin + (logoDrawn ? logoBox + 4 : 14);
  const nameY = y + 0.3;
  doc.setTextColor(...TEXT_DARK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(companyName.value, infoX, nameY, { maxWidth: pw - infoX - margin - 55 });
  doc.setFontSize(7.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...TEXT_GRAY);
  if (companyAddress.value) doc.text(companyAddress.value, infoX, nameY + 4.2, { maxWidth: pw - infoX - margin - 55 });
  if (companyPhone.value) doc.text(`WA: ${companyPhone.value}`, infoX, nameY + 8.2);
  if (props.ownerName) {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...NAVY);
    doc.text(`Laporan milik: ${props.ownerName}`, infoX, nameY + 12.2, { maxWidth: pw - infoX - margin - 55 });
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(26);
  doc.setTextColor(...NAVY);
  doc.text("LAPORAN", pw - margin, y + 2, { align: "right" });
  doc.setFontSize(10);
  doc.setTextColor(...TEXT_GRAY);
  doc.setFont("helvetica", "normal");
  doc.text(meta.value.title.replace(/^LAPORAN\s*/i, ""), pw - margin, y + 9, { align: "right" });

  // Info box berbingkai
  y += props.ownerName ? 19 : 16;
  const boxW = pw - margin * 2;
  const seg = boxW / 3;
  doc.setDrawColor(...BORDER_CLR);
  doc.setLineWidth(0.4);
  doc.roundedRect(margin, y, boxW, 10, 1.5, 1.5, "S");
  doc.line(margin + seg, y, margin + seg, y + 10);
  doc.line(margin + seg * 2, y, margin + seg * 2, y + 10);

  const infoCells = [
    { label: "JENIS", val: meta.value.title.replace(/^LAPORAN\s*/i, ""), x: margin + 3 },
    { label: "PERIODE", val: periodShortText.value, x: margin + seg + 3 },
    { label: "DICETAK", val: new Date().toLocaleDateString("id-ID"), x: margin + seg * 2 + 3 },
  ];
  doc.setFontSize(7);
  infoCells.forEach((c) => {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...TEXT_GRAY);
    doc.text(c.label + ":", c.x, y + 6.2);
    const lw = doc.getTextWidth(c.label + ": ");
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...TEXT_DARK);
    doc.text(c.val, c.x + lw, y + 6.2, { maxWidth: seg - lw - 4 });
  });

  // Tabel
  y += 16;
  buildPdfTable(doc, y);

  addSignaturesAndFooter(doc);
}

function addSignaturesAndFooter(doc) {
  const pw = doc.internal.pageSize.width;
  const ph = doc.internal.pageSize.height;
  const margin = 15;

  doc.setPage(doc.internal.getNumberOfPages());
  let sy = (doc.lastAutoTable?.finalY || 80) + 14;
  if (sy > ph - 55) {
    doc.addPage();
    sy = 32;
  }

  // Tanda tangan (tengah)
  const colW = 50;
  const gap = 15;
  const totalW = colW * 2 + gap;
  const c1 = (pw - totalW) / 2;
  const c2 = c1 + colW + gap;
  doc.setTextColor(...TEXT_DARK);
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text("Mengetahui,", c1, sy);
  doc.text("Menyiapkan,", c2, sy);
  const sigY = sy + 18;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text(companyName.value, c1 + colW / 2, sigY, { align: "center", maxWidth: colW });
  doc.text(auth.user?.name || auth.user?.user?.name || "-", c2 + colW / 2, sigY, { align: "center", maxWidth: colW });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...TEXT_GRAY);
  doc.text("Pemilik / Direktur", c1 + colW / 2, sigY + 4, { align: "center", maxWidth: colW });
  doc.text("Admin Keuangan", c2 + colW / 2, sigY + 4, { align: "center", maxWidth: colW });

  // Banner + footer semua halaman
  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    drawBanner(doc, true);
    drawBanner(doc, false);
    doc.setDrawColor(...BORDER_CLR);
    doc.setLineWidth(0.3);
    doc.line(margin, ph - 22, pw - margin, ph - 22);
    doc.setFontSize(7);
    doc.setTextColor(...TEXT_GRAY);
    doc.setFont("helvetica", "normal");
    doc.text(`Dicetak pada: ${new Date().toLocaleString("id-ID")}`, margin, ph - 17);
    doc.text("Generated by ISP System", pw - margin, ph - 17, { align: "right" });
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7.5);
    doc.text(`Halaman ${i} dari ${pageCount}`, pw / 2, ph - 5.5, { align: "center" });
  }

  window.open(doc.output("bloburl"), "_blank");
}

function buildPdfTable(doc, startY) {
  const m = 15;
  const rawRows = [];
  const tableBody = [];

  if (isMutation.value) {
    props.reportData.forEach((r) => {
      rawRows.push(r);
      const bold = r.isBold || r.isTotal;
      tableBody.push([
        { content: r.accountNo || "", styles: { fontStyle: bold ? "bold" : "normal" } },
        { content: r.accountName, styles: { fontStyle: bold ? "bold" : "normal" } },
        { content: r.saldoAwal != null ? formatCurrency(r.saldoAwal) : "", styles: { halign: "right", fontStyle: bold ? "bold" : "normal" } },
        { content: r.masuk != null ? formatCurrency(r.masuk) : "", styles: { halign: "right", fontStyle: bold ? "bold" : "normal" } },
        { content: r.keluar != null ? formatCurrency(r.keluar) : "", styles: { halign: "right", fontStyle: bold ? "bold" : "normal" } },
        { content: r.saldoAkhir != null ? formatCurrency(r.saldoAkhir) : "", styles: { halign: "right", fontStyle: bold ? "bold" : "normal" } },
      ]);
    });

    autoTable(doc, {
      startY,
      head: [["KODE", "NAMA AKUN", "SALDO AWAL", "MASUK", "KELUAR", "SALDO AKHIR"]],
      body: tableBody,
      theme: "grid",
      styles: { fontSize: 8.5, cellPadding: 3, textColor: TEXT_DARK, lineColor: BORDER_CLR, lineWidth: 0.1 },
      headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: "bold", fontSize: 8.5, halign: "left", cellPadding: 3.5 },
      columnStyles: {
        0: { cellWidth: 18, halign: "left" },
        1: { cellWidth: "auto", halign: "left" },
        2: { cellWidth: 28, halign: "right" },
        3: { cellWidth: 26, halign: "right" },
        4: { cellWidth: 26, halign: "right" },
        5: { cellWidth: 28, halign: "right" },
      },
      alternateRowStyles: { fillColor: LAVENDER },
      margin: { top: 28, bottom: 28, left: m, right: m },
      didParseCell: (data) => {
        if (data.section !== "body") return;
        const r = rawRows[data.row.index];
        if (!r) return;
        if (r.isHeader) {
          data.cell.styles.fillColor = LAVENDER_HDR;
          data.cell.styles.fontStyle = "bold";
        }
        if (r.isTotal || r.isBold) data.cell.styles.fontStyle = "bold";
        if (r.isBalanceVerify) {
          data.cell.styles.fillColor = NAVY;
          data.cell.styles.textColor = [255, 255, 255];
          data.cell.styles.fontStyle = "bold";
        }
      },
    });
    return;
  }

  props.reportData.forEach((r) => {
    rawRows.push(r);
    if (r.isHeader) {
      tableBody.push([
        { content: r.accountName.toUpperCase(), colSpan: showCode.value ? 3 : 2, styles: { fontStyle: "bold", halign: "left" } },
      ]);
      return;
    }
    const bold = r.isTotal || r.isBalanceVerify;
    let name = r.accountName;
    if (bold) name = name.toUpperCase();
    const cells = [];
    if (showCode.value) cells.push({ content: r.accountNo || "", styles: { fontStyle: bold ? "bold" : "normal" } });
    cells.push({ content: name, styles: { fontStyle: bold ? "bold" : "normal" } });
    cells.push({ content: fmtAmount(r), styles: { fontStyle: bold ? "bold" : "normal", halign: "right" } });
    tableBody.push(cells);
  });

  const head = showCode.value ? [["KODE", "NAMA AKUN", "JUMLAH"]] : [["NAMA AKUN", "JUMLAH"]];
  const columnStyles = showCode.value
    ? { 0: { cellWidth: 22, halign: "left" }, 1: { cellWidth: "auto", halign: "left" }, 2: { cellWidth: 48, halign: "right" } }
    : { 0: { cellWidth: "auto", halign: "left" }, 1: { cellWidth: 55, halign: "right" } };

  autoTable(doc, {
    startY,
    head,
    body: tableBody,
    theme: "grid",
    styles: { fontSize: 8.5, cellPadding: 3, textColor: TEXT_DARK, lineColor: BORDER_CLR, lineWidth: 0.1 },
    headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: "bold", fontSize: 8.5, halign: "left", cellPadding: 3.5 },
    columnStyles,
    alternateRowStyles: { fillColor: LAVENDER },
    margin: { top: 28, bottom: 28, left: m, right: m },
    didParseCell: (data) => {
      if (data.section !== "body") return;
      const r = rawRows[data.row.index];
      if (!r) return;
      if (r.isHeader) {
        data.cell.styles.fillColor = LAVENDER_HDR;
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.textColor = NAVY;
      }
      if (r.isTotal) data.cell.styles.fontStyle = "bold";
      if (r.isBalanceVerify) {
        data.cell.styles.fillColor = NAVY;
        data.cell.styles.textColor = [255, 255, 255];
        data.cell.styles.fontStyle = "bold";
      }
    },
  });
}

function exportExcel() {
  const rows = [];
  rows.push([companyName.value]);
  rows.push([meta.value.title]);
  rows.push([periodText.value]);
  if (props.ownerName) rows.push([`Laporan milik: ${props.ownerName}`]);
  rows.push([]);

  if (isMutation.value) {
    rows.push(["Kode", "Nama Akun", "Saldo Awal", "Masuk", "Keluar", "Saldo Akhir"]);
    props.reportData.forEach((r) => {
      rows.push([r.accountNo || "", r.accountName, r.saldoAwal ?? "", r.masuk ?? "", r.keluar ?? "", r.saldoAkhir ?? ""]);
    });
  } else {
    if (showCode.value) rows.push(["Kode", "Nama Akun", "Jumlah"]);
    else rows.push(["Nama Akun", "Jumlah"]);
    props.reportData.forEach((r) => {
      if (showCode.value) rows.push([r.accountNo || "", r.accountName, r.amount ?? ""]);
      else rows.push([r.accountName, r.amount ?? ""]);
    });
  }

  const ws = XLSX.utils.aoa_to_sheet(rows);
  const colCount = isMutation.value ? 6 : showCode.value ? 3 : 2;
  ws["!cols"] = Array.from({ length: colCount }, (_, i) => {
    let w = 12;
    rows.forEach((row) => {
      const v = row[i];
      if (v != null) w = Math.max(w, String(v).length + 2);
    });
    return { wch: Math.min(w, 50) };
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Laporan");
  const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  const dateStr = new Date().toISOString().slice(0, 10);
  const typeSlug = meta.value.title.replace(/^LAPORAN\s*/i, "").replace(/[^\w]+/g, "_");
  saveAs(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `Laporan_${typeSlug}_${dateStr}.xlsx`);
}
</script>

<template>
  <div class="max-w-4xl mx-auto">
    <div class="flex justify-end gap-2 mb-3">
      <WButton severity="gray" size="sm" @click="exportExcel">
        <WikuIcon name="file-spreadsheet" size="13" />
        Export Excel
      </WButton>
      <WButton severity="gray" size="sm" @click="printPdf">
        <WikuIcon name="printer" size="13" />
        Cetak PDF
      </WButton>
    </div>

    <div class="border border-gray-200 dark:border-[#2a2a2a] shadow-lg rounded-xl p-4 md:p-8 bg-white dark:bg-[#181818] min-h-[400px]">
      <div class="mb-6 md:mb-8 pb-4 md:pb-6 border-b-2 border-gray-200 dark:border-[#2a2a2a]">
        <div class="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-4">
          <div>
            <h2 class="text-base md:text-lg font-bold text-gray-900 dark:text-white">{{ companyName }}</h2>
            <p v-if="companyAddress" class="text-xs text-gray-500 dark:text-[#878787] mt-0.5">{{ companyAddress }}</p>
            <p v-if="companyPhone" class="text-xs text-gray-500 dark:text-[#878787]">{{ companyPhone }}</p>
          </div>
          <span class="self-start text-[10px] font-bold text-indigo-600 dark:text-indigo-400 tracking-wide border border-indigo-200 dark:border-indigo-500/30 rounded px-2 py-0.5">
            {{ meta.badge }}
          </span>
        </div>
        <p v-if="ownerName" class="text-xs font-semibold text-primary mb-3">Laporan milik: {{ ownerName }}</p>
        <div class="bg-gray-50 dark:bg-white/[0.04] rounded-lg py-3 text-center">
          <h3 class="text-sm md:text-base font-bold text-gray-800 dark:text-gray-200">{{ meta.title }}</h3>
          <p class="text-xs text-gray-500 dark:text-[#878787] mt-0.5">{{ periodText }}</p>
        </div>
      </div>

      <!-- Ringkasan Mutasi -->
      <div v-if="isMutation && mutationSummary" class="grid grid-cols-3 gap-3 mb-5">
        <div class="rounded-lg border border-emerald-200 dark:border-emerald-500/20 bg-emerald-50 dark:bg-emerald-500/10 p-3 text-center">
          <p class="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">Total Masuk</p>
          <p class="text-sm font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">{{ formatCurrency(mutationSummary.masuk) }}</p>
        </div>
        <div class="rounded-lg border border-red-200 dark:border-red-500/20 bg-red-50 dark:bg-red-500/10 p-3 text-center">
          <p class="text-[10px] text-red-600 dark:text-red-400 font-medium">Total Keluar</p>
          <p class="text-sm font-bold text-red-700 dark:text-red-300 mt-0.5">{{ formatCurrency(mutationSummary.keluar) }}</p>
        </div>
        <div class="rounded-lg border border-indigo-200 dark:border-indigo-500/20 bg-indigo-50 dark:bg-indigo-500/10 p-3 text-center">
          <p class="text-[10px] text-indigo-600 dark:text-indigo-400 font-medium">Sisa Mutasi</p>
          <p class="text-sm font-bold text-indigo-700 dark:text-indigo-300 mt-0.5">{{ formatCurrency(mutationSummary.saldoAkhir) }}</p>
        </div>
      </div>

      <!-- Tabel -->
      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-xs">
          <thead>
            <tr v-if="isMutation">
              <th class="bg-gray-50 dark:bg-white/[0.04] text-gray-500 dark:text-[#878787] font-semibold text-[11px] px-2 py-2 border-b border-gray-200 dark:border-[#2a2a2a] text-left">Kode</th>
              <th class="bg-gray-50 dark:bg-white/[0.04] text-gray-500 dark:text-[#878787] font-semibold text-[11px] px-2 py-2 border-b border-gray-200 dark:border-[#2a2a2a] text-left">Nama Akun</th>
              <th class="bg-gray-50 dark:bg-white/[0.04] text-gray-500 dark:text-[#878787] font-semibold text-[11px] px-2 py-2 border-b border-gray-200 dark:border-[#2a2a2a] text-right">Saldo Awal</th>
              <th class="bg-gray-50 dark:bg-white/[0.04] text-gray-500 dark:text-[#878787] font-semibold text-[11px] px-2 py-2 border-b border-gray-200 dark:border-[#2a2a2a] text-right">Masuk</th>
              <th class="bg-gray-50 dark:bg-white/[0.04] text-gray-500 dark:text-[#878787] font-semibold text-[11px] px-2 py-2 border-b border-gray-200 dark:border-[#2a2a2a] text-right">Keluar</th>
              <th class="bg-gray-50 dark:bg-white/[0.04] text-gray-500 dark:text-[#878787] font-semibold text-[11px] px-2 py-2 border-b border-gray-200 dark:border-[#2a2a2a] text-right">Saldo Akhir</th>
            </tr>
            <tr v-else>
              <th v-if="showCode" class="bg-gray-50 dark:bg-white/[0.04] text-gray-500 dark:text-[#878787] font-semibold text-[11px] px-2 py-2 border-b border-gray-200 dark:border-[#2a2a2a] text-left w-20">Kode</th>
              <th class="bg-gray-50 dark:bg-white/[0.04] text-gray-500 dark:text-[#878787] font-semibold text-[11px] px-2 py-2 border-b border-gray-200 dark:border-[#2a2a2a] text-left">Nama Akun</th>
              <th class="bg-gray-50 dark:bg-white/[0.04] text-gray-500 dark:text-[#878787] font-semibold text-[11px] px-2 py-2 border-b border-gray-200 dark:border-[#2a2a2a] text-right w-32">Jumlah</th>
            </tr>
          </thead>
          <tbody>
            <template v-if="isMutation">
              <tr v-for="(r, i) in reportData" :key="i" :class="rowClass(r)">
                <td class="px-2 py-1.5 border-b border-gray-100 dark:border-[#2a2a2a] text-gray-500 dark:text-[#878787]">{{ r.accountNo || '' }}</td>
                <td class="px-2 py-1.5 border-b border-gray-100 dark:border-[#2a2a2a] text-gray-700 dark:text-gray-300" :class="{ 'font-bold': r.isBold }">{{ r.accountName }}</td>
                <td class="px-2 py-1.5 border-b border-gray-100 dark:border-[#2a2a2a] text-right text-gray-700 dark:text-gray-300 tabular-nums">{{ r.saldoAwal != null ? formatCurrency(r.saldoAwal) : '' }}</td>
                <td class="px-2 py-1.5 border-b border-gray-100 dark:border-[#2a2a2a] text-right text-emerald-600 dark:text-emerald-400 tabular-nums">{{ r.masuk != null ? formatCurrency(r.masuk) : '' }}</td>
                <td class="px-2 py-1.5 border-b border-gray-100 dark:border-[#2a2a2a] text-right text-red-600 dark:text-red-400 tabular-nums">{{ r.keluar != null ? formatCurrency(r.keluar) : '' }}</td>
                <td class="px-2 py-1.5 border-b border-gray-100 dark:border-[#2a2a2a] text-right text-gray-700 dark:text-gray-300 tabular-nums" :class="{ 'font-bold': r.isBold }">{{ r.saldoAkhir != null ? formatCurrency(r.saldoAkhir) : '' }}</td>
              </tr>
            </template>
            <template v-else>
              <tr v-for="(r, i) in reportData" :key="i" :class="rowClass(r)">
                <td v-if="showCode" class="px-2 py-1.5 border-b border-gray-100 dark:border-[#2a2a2a] text-gray-500 dark:text-[#878787]">{{ r.accountNo || '' }}</td>
                <td class="px-2 py-1.5 border-b border-gray-100 dark:border-[#2a2a2a] text-gray-700 dark:text-gray-300" :class="{ 'pl-6': r.accountNo && !r.isTotal && !r.isHeader }">{{ r.accountName }}</td>
                <td class="px-2 py-1.5 border-b border-gray-100 dark:border-[#2a2a2a] text-right tabular-nums" :class="r.isBalanceVerify ? 'text-indigo-700 dark:text-indigo-300' : 'text-gray-700 dark:text-gray-300'">{{ fmtAmount(r) }}</td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>

      <div class="mt-8 pt-4 border-t border-gray-200 dark:border-[#2a2a2a] flex justify-between text-[10px] text-gray-400 dark:text-[#878787]">
        <span>Dicetak pada: {{ new Date().toLocaleString("id-ID") }}</span>
        <span>Generated by ISP System</span>
      </div>
    </div>
  </div>
</template>
