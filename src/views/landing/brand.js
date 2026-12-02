export const BRAND = {
  name: "MY BGRIDGE",
  tagline: "CONNECTING US ALL",
  parent: "PT. Industri Quality Internasional",
  logo: "/img/logo/logo-new.png",
  hero: "/img/family.png",
  // TODO: ganti dengan nomor WhatsApp resmi BGRIDGE
  whatsapp: "https://wa.me/6285852281117",
};

export const NAV_LINKS = [
  { label: "Home", id: "home" },
  { label: "Paket Internet", id: "paket" },
  { label: "Keunggulan", id: "keunggulan" },
  { label: "Coverage", id: "coverage" },
  { label: "FAQ", id: "faq" },
  { label: "Kontak", id: "kontak" },
];

export function scrollToId(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}
