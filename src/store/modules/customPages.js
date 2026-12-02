import { defineStore } from "pinia";
import { ref } from "vue";
import { dummyCustomPages } from "@/assets/data/dummyData";

const STORAGE_KEY = "workspaceCustomPages";
const DELETED_DUMMY_KEY = "workspaceDeletedDummy";

function load(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    if (saved) return JSON.parse(saved);
  } catch {}
  return fallback;
}

function save(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

export const useCustomPagesStore = defineStore("customPages", () => {
  const pages = ref(load(STORAGE_KEY, []));
  const deletedDummy = ref(load(DELETED_DUMMY_KEY, []));

  function getAll() {
    const all = dummyCustomPages
      .filter(p => !deletedDummy.value.includes(p.slug))
      .map(p => ({ ...p, isCustom: true }));
    for (const p of pages.value) {
      if (!all.find(x => x.slug === p.slug)) all.push(p);
    }
    return all;
  }

  function getBySlug(slug) {
    return getAll().find(p => p.slug === slug) || null;
  }

  function create({ name, icon, color }) {
    const slug = name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
    if (getBySlug(slug)) return null;
    const newPage = { id: Date.now(), name, slug, icon: icon || "file-text", color: color || "#769cfb", blocks: [], isCustom: true };
    pages.value.push(newPage);
    save(STORAGE_KEY, pages.value);
    return newPage;
  }

  function remove(slug) {
    pages.value = pages.value.filter(p => p.slug !== slug);
    save(STORAGE_KEY, pages.value);
    // Track deleted dummy pages
    const isDummy = dummyCustomPages.some(p => p.slug === slug);
    if (isDummy && !deletedDummy.value.includes(slug)) {
      deletedDummy.value.push(slug);
      save(DELETED_DUMMY_KEY, deletedDummy.value);
    }
  }

  function getOrInit(slug) {
    let custom = pages.value.find(p => p.slug === slug);
    if (!custom) {
      const dummy = dummyCustomPages.find(p => p.slug === slug);
      if (dummy) {
        custom = { ...dummy, isCustom: true, blocks: [...(dummy.blocks || [])] };
        pages.value.push(custom);
        save(STORAGE_KEY, pages.value);
      }
    }
    return custom;
  }

  function addBlock(slug, block) {
    const custom = getOrInit(slug);
    if (!custom) return;
    block.id = Date.now();
    block.order = custom.blocks.length;
    custom.blocks.push(block);
    save(STORAGE_KEY, pages.value);
  }

  function removeBlock(slug, blockId) {
    const custom = getOrInit(slug);
    if (!custom) return;
    custom.blocks = custom.blocks.filter(b => b.id !== blockId);
    save(STORAGE_KEY, pages.value);
  }

  function updateBlock(slug, blockId, data) {
    const custom = getOrInit(slug);
    if (!custom) return;
    const block = custom.blocks.find(b => b.id === blockId);
    if (block) Object.assign(block, data);
    save(STORAGE_KEY, pages.value);
  }

  function edit(oldSlug, { name, slug: newSlug, icon, color }) {
    // Update slug reference in pages
    const idx = pages.value.findIndex(p => p.slug === oldSlug);
    if (idx > -1) {
      if (newSlug !== oldSlug) {
        // Check if new slug already taken
        if (getBySlug(newSlug) && oldSlug !== newSlug) return;
        pages.value[idx].slug = newSlug;
      }
      if (name) pages.value[idx].name = name;
      if (icon) pages.value[idx].icon = icon;
      if (color) pages.value[idx].color = color;
      save(STORAGE_KEY, pages.value);
    }
  }

  return { pages, getAll, getBySlug, create, remove, edit, addBlock, removeBlock, updateBlock };
});
