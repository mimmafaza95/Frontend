<script setup>
import { computed, ref } from 'vue'
import WikuIcon from '@/components/WikuIcon.vue'

const props = defineProps({
  item: { type: Object, default: null },
  listAllOdp: { type: Array, default: () => [] },
  showServerLines: { type: Boolean, default: true },
})

const emit = defineEmits(['close', 'edit', 'delete', 'toggle-server-lines'])

const showPreview = ref(false)

const relatedMembers = computed(() => {
  if (!props.item || props.item.type !== 'odp') return []
  const fromMembers = props.listAllOdp.flatMap(l => l.members || [])
  const fromCustomers = props.listAllOdp.filter(i => i.type === 'customer')
  return [...fromMembers, ...fromCustomers].filter(m => m.vendorOdpId === props.item.id)
})

const hasImage = computed(() => props.item?.imageOdp || props.item?.imageHome || props.item?.imagePath)
const imageSrc = computed(() => props.item?.imageOdp || props.item?.imageHome || props.item?.imagePath)

const isCustomer = computed(() => !!props.item && (props.item.type === 'customer' || (!props.item.type && !!props.item.customerCode)))
const isOdpLike = computed(() => props.item?.type === 'odp' || props.item?.type === 'odc')
const isModuleItem = computed(() => !!props.item?._moduleItem)
const isServer = computed(() => props.item?.type === 'server')
const typeLabel = computed(() => {
  const i = props.item
  if (!i) return ''
  if (i._moduleItem) return i.moduleName || 'Data Module'
  return (i.type || (i.customerCode ? 'customer' : '') || '').toUpperCase()
})
const typeIcon = computed(() => {
  const i = props.item
  if (i?._moduleItem) return 'layers'
  if (i?.type === 'odc') return 'box'
  if (i?.type === 'odp') return 'git-branch'
  if (i?.type === 'server') return 'server'
  return 'user'
})
const typeIconClass = computed(() => {
  const i = props.item
  if (i?._moduleItem) return 'bg-primary/20 text-primary'
  if (i?.type === 'odc') return 'bg-[#4F46E5]/20 text-[#4F46E5]'
  if (i?.type === 'odp') return 'bg-primary/20 text-primary'
  if (i?.type === 'server') return 'bg-[#F59E0B]/20 text-[#F59E0B]'
  return 'bg-[#22C55E]/20 text-[#22C55E]'
})
const displayName = computed(() => {
  const i = props.item
  if (!i) return ''
  return i.name || i.user?.name || i.username || i.customerCode || '-'
})
const directionsUrl = computed(() => {
  const i = props.item
  if (!i?.latitude || !i?.longitude) return null
  return `https://www.google.com/maps/dir/?api=1&destination=${i.latitude},${i.longitude}`
})
</script>

<template>
  <div v-if="item" class="fixed sm:static inset-x-0 bottom-0 sm:inset-auto sm:w-64 z-[1100] bg-gray-50 dark:bg-[#181818] border-t sm:border-t-0 sm:border-l border-gray-200 dark:border-[#262626] sm:flex-shrink-0 overflow-y-auto p-3 max-h-[55vh] sm:max-h-none rounded-t-xl sm:rounded-none shadow-[0_-8px_24px_rgba(0,0,0,0.15)] sm:shadow-none">
    <div class="flex items-center justify-between mb-3">
      <h3 class="text-xs font-bold text-gray-900 dark:text-white">Node Details</h3>
      <button @click="emit('close')" class="text-gray-500 dark:text-[#878787] hover:text-gray-900 dark:hover:text-white cursor-pointer border-none bg-transparent p-0.5">
        <WikuIcon name="x" size="14" />
      </button>
    </div>

    <!-- Image (tidak ditampilkan untuk server — cukup ikon di kartu) -->
    <template v-if="!isServer">
      <div v-if="hasImage" @click="showPreview = true" class="relative mb-3 rounded-lg overflow-hidden border border-gray-200 dark:border-[#262626] h-24 bg-gray-100 dark:bg-[#0c0c0c] cursor-zoom-in">
        <img :src="imageSrc" class="w-full h-full object-cover" />
        <span class="absolute bottom-1 right-1 p-1 rounded bg-black/55 text-white flex items-center justify-center pointer-events-none">
          <WikuIcon name="maximize-2" size="10" />
        </span>
      </div>
      <div v-else class="mb-3 rounded-lg overflow-hidden border border-gray-200 dark:border-[#262626] h-20 flex items-center justify-center bg-gray-100 dark:bg-[#0c0c0c]">
        <WikuIcon name="image" size="18" class="text-gray-400 dark:text-[#555]" />
      </div>
    </template>

    <div class="bg-white dark:bg-[#0c0c0c] border border-gray-200 dark:border-[#262626] rounded-lg p-3 mb-3">
      <div class="flex items-center gap-2.5 mb-2">
        <div class="w-7 h-7 rounded flex items-center justify-center" :class="typeIconClass">
          <WikuIcon :name="typeIcon" size="13" />
        </div>
        <div>
          <p class="text-xs font-bold text-gray-900 dark:text-white truncate max-w-[150px]">{{ displayName }}</p>
          <p class="text-[10px] text-gray-500 dark:text-[#878787]">Type: {{ typeLabel }}</p>
        </div>
      </div>
      <div v-if="isOdpLike" class="grid grid-cols-2 gap-2 mt-3">
        <div class="bg-gray-100 dark:bg-[#181818] p-2 rounded"><p class="text-[9px] text-gray-500 dark:text-[#878787] uppercase">Capacity</p><p class="text-xs font-bold text-gray-900 dark:text-white">{{ item.totalPort || 0 }} Ports</p></div>
        <div class="bg-gray-100 dark:bg-[#181818] p-2 rounded"><p class="text-[9px] text-gray-500 dark:text-[#878787] uppercase">Terpakai</p><p class="text-xs font-bold text-primary">{{ item.portUsed || 0 }}</p></div>
      </div>
    </div>

    <!-- Module Item Info -->
    <div v-if="isModuleItem" class="bg-white dark:bg-[#0c0c0c] border border-gray-200 dark:border-[#262626] rounded-lg p-3 mb-3 space-y-2">
      <div v-if="item.description">
        <p class="text-[9px] text-gray-500 dark:text-[#878787] uppercase tracking-wider mb-1">Deskripsi</p>
        <p class="text-xs text-gray-700 dark:text-zinc-300 whitespace-pre-wrap">{{ item.description }}</p>
      </div>
      <div v-if="item.relatedLabel">
        <p class="text-[9px] text-gray-500 dark:text-[#878787] uppercase tracking-wider mb-1">Relasi</p>
        <p class="text-xs font-medium text-gray-900 dark:text-white">{{ item.relatedLabel }}</p>
      </div>
      <div v-if="!item.description && !item.relatedLabel" class="text-[10px] text-gray-500 dark:text-[#878787] italic">Belum ada deskripsi / relasi</div>
    </div>

    <!-- Customer Info -->
    <div v-if="isCustomer" class="bg-white dark:bg-[#0c0c0c] border border-gray-200 dark:border-[#262626] rounded-lg p-3 mb-3 space-y-1.5">
      <div class="flex items-center gap-2">
        <div class="w-2 h-2 rounded-full" :class="item.isConnected ? 'bg-green-500' : 'bg-red-500'"></div>
        <span class="text-xs font-medium" :class="item.isConnected ? 'text-green-500' : 'text-red-500'">{{ item.isConnected ? 'Online' : 'Offline' }}</span>
      </div>
      <div v-if="item.customerCode" class="flex justify-between text-xs"><span class="text-gray-500 dark:text-[#878787]">Kode</span><span class="font-medium text-gray-900 dark:text-white">{{ item.customerCode }}</span></div>
      <div v-if="item.username" class="flex justify-between text-xs"><span class="text-gray-500 dark:text-[#878787]">Username</span><span class="font-medium text-gray-900 dark:text-white">{{ item.username }}</span></div>
      <div v-if="item.odpPort" class="flex justify-between text-xs"><span class="text-gray-500 dark:text-[#878787]">Port ODP</span><span class="font-medium text-gray-900 dark:text-white">{{ item.odpPort }}</span></div>
    </div>

    <div v-if="isOdpLike" class="space-y-1 text-xs mb-3">
      <div class="flex justify-between"><span class="text-gray-500 dark:text-[#878787]">Total</span><span class="font-bold text-gray-900 dark:text-white">{{ item.totalPort || 0 }}</span></div>
      <div class="flex justify-between"><span class="text-gray-500 dark:text-[#878787]">Terpakai</span><span class="font-bold text-primary">{{ item.portUsed || 0 }}</span></div>
      <div class="flex justify-between"><span class="text-gray-500 dark:text-[#878787]">Sisa</span><span class="font-bold text-green-500">{{ item.portAvailable || 0 }}</span></div>
    </div>

    <!-- Lat/Lng (non ODP/ODC) -->
    <div v-if="!isOdpLike && (item.latitude || item.longitude)" class="space-y-1 text-xs mb-3">
      <div v-if="item.latitude" class="flex justify-between"><span class="text-gray-500 dark:text-[#878787]">Latitude</span><span class="font-medium text-gray-900 dark:text-white">{{ item.latitude }}</span></div>
      <div v-if="item.longitude" class="flex justify-between"><span class="text-gray-500 dark:text-[#878787]">Longitude</span><span class="font-medium text-gray-900 dark:text-white">{{ item.longitude }}</span></div>
    </div>

    <!-- Related Customers for ODP -->
    <div v-if="item.type === 'odp'" class="mb-3">
      <div class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider mb-2">Pelanggan ({{ relatedMembers.length }})</div>
      <div class="space-y-1 max-h-40 overflow-y-auto">
        <div v-for="m in relatedMembers" :key="m.id" class="flex items-center gap-2 px-2 py-1.5 rounded text-xs bg-white dark:bg-[#0c0c0c] border border-gray-200 dark:border-[#262626]">
          <div class="w-1.5 h-1.5 rounded-full flex-shrink-0" :class="m.isConnected ? 'bg-green-500' : 'bg-red-500'"></div>
          <div class="min-w-0 flex-1">
            <p class="truncate font-medium text-gray-900 dark:text-white">{{ m.user?.name || m.customerCode || m.name || '-' }}</p>
            <p class="text-[9px] text-gray-500 dark:text-[#878787]">{{ m.customerCode || '' }} · Port {{ m.odpPort || '-' }}</p>
          </div>
        </div>
        <div v-if="relatedMembers.length === 0" class="text-[10px] text-gray-500 dark:text-[#878787] italic px-1">Belum ada pelanggan</div>
      </div>
    </div>

    <div class="flex gap-2">
      <button v-if="!isServer" @click="emit('edit', item)" class="flex-1 py-1.5 bg-white dark:bg-[#0c0c0c] hover:bg-gray-200 dark:hover:bg-[#222] rounded text-xs font-medium border border-gray-200 dark:border-[#262626] cursor-pointer flex items-center justify-center gap-1">
        <WikuIcon name="pencil" size="11" /> Edit
      </button>
      <button v-if="isOdpLike || isModuleItem" @click="emit('delete', item)" class="flex-1 py-1.5 bg-red-500/10 hover:bg-red-500/20 rounded text-xs font-medium border border-red-500/20 text-red-500 cursor-pointer flex items-center justify-center gap-1">
        <WikuIcon name="trash-2" size="11" /> Hapus
      </button>
    </div>

    <a v-if="directionsUrl" :href="directionsUrl" target="_blank"
      class="mt-2 w-full py-2 bg-primary/10 hover:bg-primary/20 text-primary rounded text-xs font-semibold border border-primary/20 cursor-pointer flex items-center justify-center gap-1.5 transition-colors no-underline">
      <WikuIcon name="navigation" size="11" /> Petunjuk Arah
    </a>

    <div v-if="isServer" class="mt-3 pt-2 border-t border-gray-200 dark:border-[#262626]">
      <button @click="emit('toggle-server-lines')"
        class="flex items-center gap-2 w-full py-1.5 px-2 rounded-lg text-xs font-medium border cursor-pointer transition-colors"
        :class="showServerLines
          ? 'bg-primary/10 border-primary/20 text-primary hover:bg-primary/20'
          : 'bg-gray-100 dark:bg-[#222] border-gray-200 dark:border-[#333] text-gray-500 dark:text-[#878787] hover:bg-gray-200 dark:hover:bg-[#2a2a2a]'">
        <WikuIcon name="arrow-right-left" size="11" />
        <span class="flex-1 text-left">Garis Koneksi</span>
        <div class="w-4 h-4 rounded border flex items-center justify-center transition-colors"
          :class="showServerLines ? 'bg-primary border-primary' : 'border-gray-300 dark:border-[#444]'">
          <WikuIcon v-if="showServerLines" name="check" size="10" class="text-white" />
        </div>
      </button>
    </div>

    <!-- Preview gambar full screen -->
    <Teleport to="body">
      <div v-if="showPreview" class="fixed inset-0 z-[10010] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4">
        <button class="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer border-none transition-colors" @click="showPreview = false">
          <WikuIcon name="x" size="16" />
        </button>
        <img :src="imageSrc" class="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl" />
        <p class="absolute bottom-4 left-0 right-0 text-center text-[11px] text-white/70 px-6 truncate">{{ displayName }}</p>
      </div>
    </Teleport>
  </div>
</template>
