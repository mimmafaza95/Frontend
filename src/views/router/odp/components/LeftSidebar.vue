<script setup>
import { ref, computed } from 'vue'
import { allMapModules, enabledMapModules, getModuleData } from '@/store/mapModuleStore'
import WikuIcon from '@/components/WikuIcon.vue'

const props = defineProps({
  listAllOdp: { type: Array, default: () => [] },
  servers: { type: Array, default: () => [] },
  searchQuery: { type: String, default: '' },
  selectedId: { type: [Number, String], default: null },
  activeModuleName: { type: String, default: null },
})

const emit = defineEmits(['select', 'edit', 'delete', 'add', 'update:searchQuery'])

const show = ref(true)
const itemMenuTarget = ref(null)
const itemMenuPos = ref({ top: 0, left: 0 })
const itemMenuData = ref(null)

const enabledMods = computed(() => {
  let mods = allMapModules.value.filter(m => enabledMapModules.value.includes(m.name))
  if (props.activeModuleName) mods = mods.filter(m => m.name === props.activeModuleName)
  return mods
})

const groupedData = computed(() => {
  return enabledMods.value.map(mod => {
    const items = mod.isCustom
      ? (getModuleData(mod.type) || [])
      : mod.type === 'server'
        ? props.servers
        : props.listAllOdp.filter(i => i.type === mod.type)
    const filtered = props.searchQuery
      ? items.filter(i => i.name?.toLowerCase().includes(props.searchQuery.toLowerCase()))
      : items
    return { ...mod, items: filtered, total: items.length }
  })
})

function openMenu(item, event) {
  itemMenuData.value = item
  const rect = event.currentTarget.getBoundingClientRect()
  itemMenuPos.value = { top: rect.bottom + 2, left: rect.right - 120 }
  itemMenuTarget.value = item.id
}

function closeMenu() {
  itemMenuTarget.value = null
  itemMenuData.value = null
}

function handleEdit() {
  emit('edit', itemMenuData.value)
  closeMenu()
}

function handleDelete() {
  emit('delete', itemMenuData.value)
  closeMenu()
}
</script>

<template>
  <div v-if="itemMenuTarget" class="fixed inset-0 z-[9998]" @click="closeMenu"></div>
  <div v-if="itemMenuTarget && itemMenuData" class="fixed z-[9999] bg-white dark:bg-[#181818] border border-gray-200 dark:border-[#262626] rounded-lg shadow-xl py-1 min-w-[120px]" :style="{ top: itemMenuPos.top + 'px', left: itemMenuPos.left + 'px' }">
    <button @click="handleEdit" class="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-gray-700 dark:text-zinc-300 hover:bg-gray-200 dark:hover:bg-white/10 cursor-pointer border-none bg-transparent">
      <WikuIcon name="pencil" size="11" /> Edit
    </button>
    <button @click="handleDelete" class="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-red-500 hover:bg-red-500/10 cursor-pointer border-none bg-transparent">
      <WikuIcon name="trash-2" size="11" /> Hapus
    </button>
  </div>

  <button v-if="!show" @click="show = true" class="hidden sm:flex flex-shrink-0 w-5 bg-gray-50 dark:bg-[#181818] border-r border-gray-200 dark:border-[#262626] items-center justify-center cursor-pointer border-none text-gray-500 dark:text-[#878787] hover:text-gray-900 dark:hover:text-white transition-colors">
    <WikuIcon name="chevrons-right" size="12" />
  </button>

  <aside :class="show ? 'w-56' : 'w-0'" class="hidden sm:flex bg-gray-50 dark:bg-[#181818] border-r border-gray-200 dark:border-[#262626] flex-col flex-shrink-0 overflow-hidden transition-all duration-200">
    <div v-if="show" class="p-2.5 border-b border-gray-200 dark:border-[#262626]">
      <div class="flex items-center justify-between">
        <span class="text-[11px] font-semibold text-gray-900 dark:text-zinc-100">ODC/ODP Data</span>
        <button @click="show = false" class="p-0.5 rounded text-gray-500 dark:text-[#878787] hover:text-gray-900 dark:hover:text-white cursor-pointer border-none bg-transparent">
          <WikuIcon name="chevrons-left" size="12" />
        </button>
      </div>
      <div class="flex items-center gap-1.5 bg-gray-100 dark:bg-[#0c0c0c] border border-gray-200 dark:border-[#262626] rounded px-2 py-0.5 mt-1.5">
        <WikuIcon name="search" size="10" class="text-gray-500 dark:text-[#878787]" />
        <input :value="searchQuery" @input="$emit('update:searchQuery', $event.target.value)" placeholder="Cari..." class="bg-transparent border-none outline-none text-[10px] w-full text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-[#878787]" />
      </div>
    </div>
    <template v-if="show">
      <div v-for="(group, gi) in groupedData" :key="group.type" class="flex flex-col" :class="{ 'flex-1 min-h-0': gi === groupedData.length - 1 }">
        <div class="flex-shrink-0 px-2.5 pt-2 pb-1 flex items-center justify-between" :class="{ 'border-t border-gray-200 dark:border-[#262626]': groupedData[0] !== group }">
          <span class="text-[10px] font-bold uppercase tracking-wider" :style="{ color: group.color || '#878787' }">{{ group.name }} ({{ group.total }})</span>
          <button v-if="group.type === 'odp' || group.type === 'odc' || group.isCustom" @click.stop="emit('add', group.type, { name: group.name, icon: group.icon, color: group.color })" class="p-0.5 rounded text-gray-500 dark:text-[#878787] hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-white/10 cursor-pointer border-none bg-transparent transition-colors">
            <WikuIcon name="plus" size="11" />
          </button>
        </div>
        <div class="overflow-y-auto flex-1 min-h-0">
          <div v-if="group.items.length === 0" class="px-2.5 py-2 text-[10px] text-gray-500 dark:text-[#878787] italic">Belum ada data</div>
          <div v-for="item in group.items" :key="item.id"
            class="flex items-center gap-2 px-2.5 py-1.5 text-xs hover:bg-gray-100 dark:hover:bg-white/5 cursor-pointer transition-colors border-b border-gray-200/30 dark:border-[#262626]/30"
            :class="selectedId === item.id ? 'bg-gray-200 dark:bg-white/10 text-gray-900 dark:text-white' : 'text-gray-900 dark:text-zinc-300'"
            @click="emit('select', item)">
            <WikuIcon :name="group.icon || 'map-pin'" size="12" :color="group.color || '#878787'" />
            <span class="truncate font-medium flex-1">{{ item.name }}</span>
            <span class="text-[10px] text-gray-500 dark:text-[#878787]">{{ item.portAvailable || item.totalPort || '' }}</span>
            <button v-if="item.type !== 'server'" @click.stop="openMenu(item, $event)" class="p-0.5 rounded text-gray-500 dark:text-[#878787] hover:text-gray-900 dark:hover:text-white cursor-pointer border-none bg-transparent">
              <WikuIcon name="more-horizontal" size="11" />
            </button>
          </div>
        </div>
      </div>
    </template>
  </aside>
</template>
