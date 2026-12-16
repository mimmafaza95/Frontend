<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/store/auth'
import { useBrandingStore } from '@/store/branding'
import { useDarkMode } from '@/composables/useDarkMode'
import { useToastStore } from '@/stores/toast'
import { useConfirmStore } from '@/stores/confirm'
import AppIcon from '@/components/AppIcon.vue'
import ApiService from '@/service/ApiService'
import railsConfig from '@/assets/data/sidebarIsp.json'
import { allMapModules, getModuleData, mapListRows, fetchMapModules, fetchMapModuleItems, addCustomModule, updateCustomModule, removeCustomModule } from '@/store/mapModuleStore'
import { useTaskStore } from '@/store/modules/task'

const taskStore = useTaskStore()

const props = defineProps({
  collapsed: Boolean,
  mobileOpen: Boolean,
  panelWidth: { type: Number, default: 212 }
})

const emit = defineEmits(['toggle', 'close-mobile', 'update:panelWidth'])

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const branding = useBrandingStore()
const { isDark, toggle: toggleDark } = useDarkMode()
const resizing = ref(false)
const showCreateMenu = ref(false)
const showCustomModuleDialog = ref(false)
const customModuleName = ref('')
const customModuleIcon = ref('map-pin')
const customModuleColor = ref('#a855f7')

const iconOptions = [
  'file-text', 'layout-grid', 'activity', 'bar-chart', 'trending-up', 'pie-chart',
  'users', 'user-plus', 'user-check', 'user-cog', 'user-x', 'user-round',
  'building-2', 'home', 'warehouse', 'store', 'map-pin', 'map', 'globe', 'navigation', 'compass',
  'server', 'router', 'wifi', 'signal', 'signal-high', 'radio', 'cable',
  'hard-drive', 'monitor', 'smartphone', 'tablet', 'printer', 'camera', 'webcam',
  'zap', 'power', 'battery', 'battery-charging', 'cpu', 'box', 'package', 'archive', 'layers',
  'git-branch', 'git-merge', 'git-pull-request', 'git-commit',
  'circle', 'circle-dot', 'square', 'square-check', 'diamond', 'triangle', 'hexagon',
  'flag', 'flag-triangle', 'star', 'heart', 'heart-handshake',
  'shield', 'shield-check', 'shield-alert', 'shield-off',
  'bell', 'bell-ring', 'bell-off', 'clock', 'calendar', 'calendar-check', 'calendar-range',
  'watch', 'alarm-clock', 'timer', 'stopwatch',
  'credit-card', 'dollar-sign', 'receipt', 'calculator', 'percent', 'badge-percent',
  'book-open', 'bookmark', 'clipboard-list', 'clipboard-check', 'clipboard',
  'list', 'list-checks', 'list-ordered', 'columns', 'table', 'filter', 'search',
  'eye', 'eye-off', 'eye-closed', 'lock', 'unlock', 'key', 'key-round',
  'settings', 'sliders', 'sliders-horizontal', 'cog', 'tool', 'wrench', 'hammer',
  'pen-tool', 'pencil', 'pencil-line', 'eraser', 'palette', 'brush', 'paint-bucket',
  'trash-2', 'trash', 'archive-restore', 'download', 'upload', 'cloud', 'cloud-download', 'cloud-upload',
  'database', 'folder', 'folder-open', 'folder-plus', 'folder-tree',
  'file', 'file-plus', 'file-minus', 'file-text', 'copy', 'clipboard',
  'link', 'link-2', 'paperclip', 'send', 'mail', 'mail-open', 'mail-plus',
  'message-circle', 'message-square', 'message-square-text',
  'phone', 'phone-call', 'phone-forwarded', 'headphones', 'volume-2',
  'music', 'music-4', 'video', 'image', 'images',
  'type', 'bold', 'italic', 'underline', 'align-left', 'align-center', 'align-right',
  'check-circle', 'check', 'check-check', 'x-circle', 'x', 'plus-circle', 'plus',
  'minus-circle', 'minus', 'help-circle', 'info', 'message-circle-warning',
  'alert-triangle', 'alert-circle', 'alert-octagon',
  'loader-2', 'refresh-ccw', 'refresh-cw', 'rotate-ccw', 'rotate-cw',
  'undo', 'redo', 'undo-dot', 'redo-dot',
  'arrow-up', 'arrow-down', 'arrow-left', 'arrow-right',
  'arrow-up-down', 'arrow-left-right', 'arrow-up-circle', 'arrow-down-circle',
  'chevron-up', 'chevron-down', 'chevron-left', 'chevron-right',
  'chevrons-up', 'chevrons-down', 'chevrons-left', 'chevrons-right',
  'maximize', 'minimize', 'expand', 'collapse', 'fullscreen',
  'target', 'crosshair', 'locate', 'locate-fixed', 'radar',
  'scan', 'scan-line', 'scan-face', 'qr-code', 'barcode', 'fingerprint',
  'rss', 'wifi-off', 'bluetooth', 'bluetooth-connected', 'bluetooth-searching',
  'cast', 'airplay', 'screen-share', 'screen-share-off',
  'sun', 'sunrise', 'sunset', 'moon', 'cloud-sun', 'cloud-moon',
  'cloud-rain', 'cloud-lightning', 'cloud-fog', 'droplets', 'umbrella',
  'thermometer', 'gauge', 'speedometer', 'tachometer',
  'truck', 'car', 'bus', 'bike', 'plane', 'ship',
  'coffee', 'cup-soda', 'utensils', 'utensils-crossed',
  'gift', 'award', 'trophy', 'medal', 'badge', 'badge-check',
  'book', 'book-a', 'book-type', 'library', 'notebook', 'notebook-text',
  'sticky-note', 'quote', 'quote-closing', 'text', 'text-cursor', 'text-selection',
  'panel-left', 'panel-right', 'panel-top', 'panel-bottom',
  'sidebar', 'sidebar-close', 'sidebar-open',
  'dock', 'dock-top', 'dock-bottom', 'columns-2', 'columns-3',
  'rows-2', 'rows-3', 'grid-2x2', 'grid-3x3',
]
const colorOptions = ['#a855f7', '#769cfb', '#22C55E', '#F59E0B', '#EF4444', '#EC4899', '#06B6D4', '#84CC16']

const openMenuModule = ref(null)
const editingModule = ref(null)
const menuPosition = ref({ top: 0, left: 0 })

function toggleModuleMenu(name, event) {
  if (openMenuModule.value === name) {
    openMenuModule.value = null
    return
  }
  const rect = event.currentTarget.getBoundingClientRect()
  menuPosition.value = {
    top: rect.bottom + 4,
    left: rect.left - 80,
  }
  openMenuModule.value = name
}

function closeModuleMenu() {
  openMenuModule.value = null
}

function editCustomModule(mod) {
  editingModule.value = mod
  customModuleName.value = mod.name
  customModuleIcon.value = mod.icon
  customModuleColor.value = mod.color
  showCustomModuleDialog.value = true
}

function openCustomModuleDialog() {
  editingModule.value = null
  customModuleName.value = ''
  showCustomModuleDialog.value = true
}

async function createCustomModule() {
  const name = customModuleName.value.trim()
  if (!name) return
  const result = editingModule.value
    ? await updateCustomModule(editingModule.value.name, { name, icon: customModuleIcon.value, color: customModuleColor.value })
    : await addCustomModule(name, customModuleIcon.value, customModuleColor.value)
  if (result.ok) {
    toast.success(result.message || 'Berhasil')
    showCustomModuleDialog.value = false
    editingModule.value = null
  } else {
    toast.error(result.message || 'Gagal menyimpan module')
  }
}

async function handleRemoveCustomModule(name) {
  const result = await removeCustomModule(name)
  if (result.ok) toast.success(result.message || 'Module dihapus')
  else toast.error(result.message || 'Gagal menghapus module')
  openMenuModule.value = null
}

const isSmallScreen = ref(false)
const mapListModule = ref(null)
let smallMq = null

function onSmallMq(e) {
  isSmallScreen.value = e.matches
  if (!e.matches) mapListModule.value = null
}

let unreadTimer = null

onMounted(() => {
  fetchMapModules()
  fetchMapModuleItems()
  taskStore.fetchUnreadCount()
  unreadTimer = setInterval(() => taskStore.fetchUnreadCount(), 60000)
  smallMq = window.matchMedia('(max-width: 639px)')
  isSmallScreen.value = smallMq.matches
  smallMq.addEventListener('change', onSmallMq)
})

onBeforeUnmount(() => {
  if (smallMq) smallMq.removeEventListener('change', onSmallMq)
  if (unreadTimer) clearInterval(unreadTimer)
})

const moduleListItems = computed(() => {
  const m = mapListModule.value
  if (!m) return []
  if (m.isCustom || String(m.type || '').startsWith('custom_')) return getModuleData(m.type) || []
  return mapListRows.value.filter(r => r.type === m.type)
})

function openModuleList(mod) {
  if (isSmallScreen.value) mapListModule.value = mod
  const target = '/master/odp?module=' + encodeURIComponent(mod.name)
  if (route.fullPath !== target) router.push(target)
}

function selectFromPanel(item) {
  const mod = mapListModule.value
  router.push({
    path: '/master/odp',
    query: { ...(mod?.name ? { module: mod.name } : {}), select: `${item.type}:${item.id}` },
  }).catch(() => {})
  emit('close-mobile')
}
const hoveredRailId = ref(null)
const pinnedRailId = ref(null)
const activeRailId = ref(null)
const panelAlwaysVisible = ref(true)

function isRouteMatch(item) {
  if (!item) return false
  if (item.route === route.path) return true
  if (item.routeName?.includes(route.name)) return true
  return false
}

for (const rail of railsConfig) {
  const items = rail.pages || rail.modules || rail.mapModules || []
  if (isRouteMatch(rail)) { activeRailId.value = rail.id; break }
  for (const item of items) {
    if (isRouteMatch(item)) { activeRailId.value = rail.id; break }
  }
  if (activeRailId.value) break
}
if (!activeRailId.value) {
  activeRailId.value = railsConfig.find(r => r.type === 'panel' || r.type === 'workspace' || r.type === 'map')?.id || null
}

watch(() => route.path, () => {
  for (const rail of railsConfig) {
    const items = rail.pages || rail.modules || rail.mapModules || []
    if (isRouteMatch(rail)) { activeRailId.value = rail.id; return }
    for (const item of items) {
      if (isRouteMatch(item)) { activeRailId.value = rail.id; return }
    }
  }
  activeRailId.value = railsConfig.find(r => r.type === 'panel' || r.type === 'workspace' || r.type === 'map')?.id || null
})

const displayId = computed(() => {
  return hoveredRailId.value || pinnedRailId.value || activeRailId.value
})

function canAccess(item) {
  return auth.hasPermission(item?.permission)
}

const filteredRailsConfig = computed(() => {
  return railsConfig
    .map((rail) => {
      const next = { ...rail }
      if (next.pages) {
        next.pages = next.pages.filter((p) => {
          if (auth.isMitra && (p.route === '/mitra' || p.routeName?.includes('mitra_list'))) return false
          return canAccess(p)
        })
      }
      if (next.modules) next.modules = next.modules.filter(canAccess)
      if (next.permission && !canAccess(next)) return null
      return next
    })
    .filter(Boolean)
    .filter((rail) => {
      if (rail.type === 'panel' || rail.type === 'workspace') {
        const items = rail.pages || rail.modules || []
        return items.length > 0
      }
      return true
    })
})

const currentRail = computed(() => {
  if (!displayId.value) return null
  return filteredRailsConfig.value.find(r => r.id === displayId.value)
})

const availableModules = computed(() => {
  const workspace = railsConfig.find(r => r.id === 'workspace')
  return (workspace?.modules || []).filter(canAccess)
})

function getMapModuleCount(type) {
  if (String(type || '').startsWith('custom_')) return (getModuleData(type) || []).length
  return mapListRows.value.filter(r => r.type === type).length
}

function onRailEnter(rail) {
  const hasPanel = rail.pages?.length > 0 || rail.modules?.length > 0 || rail.type === 'workspace' || rail.type === 'map'
  if (hasPanel) {
    hoveredRailId.value = rail.id
  }
}

function onAsideLeave() {
  hoveredRailId.value = null
}

function clickRail(rail) {
  if (rail.type === 'direct') {
    pinnedRailId.value = null
    router.push(rail.route)
    emit('close-mobile')
  } else if (rail.type === 'map') {
    pinnedRailId.value = rail.id
    mapListModule.value = null
    router.push('/master/odp')
    emit('close-mobile')
  } else {
    pinnedRailId.value = pinnedRailId.value === rail.id ? null : rail.id
    if (pinnedRailId.value === rail.id) {
      const firstPage = (rail.pages || []).find((p) => canAccess(p))
      if (firstPage?.route && route.path !== firstPage.route) {
        router.push(firstPage.route)
        emit('close-mobile')
      }
    }
  }
}

function navigate(page) {
  if (page.route) {
    router.push(page.route)
    emit('close-mobile')
  }
}

function selectTaskGroup(group) {
  taskStore.selectedGroupId = group.id
  closeTaskGroupMenu()
  if (route.path !== '/task') router.push('/task')
  emit('close-mobile')
}

const openTaskGroupMenuId = ref(null)
const taskGroupMenu = ref(null) // { id, group, top, left, flipUp }

function toggleTaskGroupMenu(id, event) {
  if (openTaskGroupMenuId.value === id) {
    closeTaskGroupMenu()
    taskGroupMenu.value = null
    return
  }
  const rect = event.currentTarget.getBoundingClientRect()
  const menuW = 112
  const menuH = 68
  const spaceBelow = window.innerHeight - rect.bottom
  const flipUp = spaceBelow < menuH + 8
  openTaskGroupMenuId.value = id
  taskGroupMenu.value = {
    id,
    group: taskStore.groups.find((g) => g.id === id),
    top: flipUp ? rect.top - menuH - 4 : rect.bottom + 4,
    left: Math.max(8, rect.right - menuW),
    flipUp,
  }
}

function closeTaskGroupMenu() {
  openTaskGroupMenuId.value = null
  taskGroupMenu.value = null
}

function editTaskGroup(group) {
  closeTaskGroupMenu()
  taskStore.openGroupForm(group)
  if (route.path !== '/task') router.push('/task')
  emit('close-mobile')
}

function removeTaskGroup(group) {
  closeTaskGroupMenu()
  confirm.show({
    title: 'Hapus Grup',
    message: `Yakin menghapus grup "${group.title}"? Semua tugas di dalamnya ikut terhapus.`,
    onAccept: async () => {
      const res = await taskStore.deleteGroup(group.id)
      if (res.success) {
        toast.success('Berhasil', 'Grup dihapus')
        if (taskStore.selectedGroupId === group.id) {
          taskStore.selectedGroupId = taskStore.groups[0]?.id || null
        }
      } else {
        toast.error('Gagal', res.message)
      }
    },
  })
}

function openAddTaskGroup() {
  closeTaskGroupMenu()
  taskStore.openGroupForm()
  if (route.path !== '/task') router.push('/task')
  emit('close-mobile')
}

watch(() => currentRail.value?.id, (id) => {
  closeTaskGroupMenu()
  if (id === 'task' && taskStore.groups.length === 0) {
    taskStore.fetchGroups()
  }
})

const showInviteMenu = ref(false)
const confirm = useConfirmStore()
const toast = useToastStore()
const showInviteDialog = ref(false)
const inviteEmail = ref('')
const selectedRole = ref(null)
const roles = ref([])
const loadingRoles = ref(false)
const sendingInvite = ref(false)

const canInviteStaff = computed(() => auth.hasPermission('user_manager_create'))
const canViewStaff = computed(() => auth.hasPermission('user_manager_view'))
const canViewRole = computed(() => auth.hasPermission('user_manager_view'))
const canManageStaff = computed(() => canInviteStaff.value || canViewStaff.value)

function openRolePage() {
  if (!canViewRole.value) return
  showInviteDialog.value = false
  showInviteMenu.value = false
  router.push('/setting/user-management/role')
}

function fetchRoles() {
  if (!canViewRole.value) return
  loadingRoles.value = true
  ApiService.query('isp/role/list')
    .then(res => {
      if (res.data?.success) {
        roles.value = (res.data.data || []).map(r => ({ name: r.name, value: (r.value || r.name).toLowerCase().replace(/\s+/g, '_') }))
      }
    })
    .catch(() => {
      roles.value = []
    })
    .finally(() => {
      loadingRoles.value = false
    })
}

async function sendInvitation() {
  if (!canInviteStaff.value || !inviteEmail.value || !selectedRole.value) return
  sendingInvite.value = true
  try {
    const res = await ApiService.post('invite/send', {
      email: inviteEmail.value,
      role: selectedRole.value.value,
    })
    if (res?.data?.success) {
      toast.success('Undangan berhasil dikirim')
      inviteEmail.value = ''
      selectedRole.value = null
      showInviteDialog.value = false
    } else {
      toast.error(res?.data?.message || 'Gagal mengirim undangan')
    }
  } catch {
    toast.error('Gagal menghubungi server')
  } finally {
    sendingInvite.value = false
  }
}

const quickActions = computed(() => {
  const actions = [
    { name: 'Pelanggan Baru', route: '/customer', icon: 'user-plus', permission: 'customer_create' },
    { name: 'Mitra Baru', route: '/mitra', icon: 'building-2', permission: 'mitra_create' },
    { name: 'Transaksi Baru', route: '/transaction', icon: 'plus-circle', permission: 'transaction_create' }
  ]
  return actions.filter((a) => auth.hasPermission(a.permission) && !(a.route === '/mitra' && auth.isMitra))
})

function startResize(e) {
  resizing.value = true
  document.addEventListener('mousemove', onResize)
  document.addEventListener('mouseup', stopResize)
  e.preventDefault()
}

function onResize(e) {
  if (!resizing.value) return
  const panelW = Math.max(180, Math.min(360, e.clientX - 48))
  emit('update:panelWidth', panelW)
}

function stopResize() {
  resizing.value = false
  document.removeEventListener('mousemove', onResize)
  document.removeEventListener('mouseup', stopResize)
}
</script>

<template>
  <aside
    class="flex-shrink-0 flex z-[9985] fixed lg:static inset-y-0 left-0 transition-transform duration-200 select-none"
    :class="mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'"
    @mouseleave="onAsideLeave"
  >
    <!-- RAIL -->
    <div class="w-[52px] flex-shrink-0 flex flex-col items-center border-r border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#0c0c0c] h-full">
      <div class="h-12 flex items-center justify-center border-b border-gray-200 dark:border-[#2a2a2a] w-full flex-shrink-0">
        <img v-if="branding.logo" :src="branding.logo" alt="Logo" class="w-6 h-6 object-contain rounded" />
        <div v-else class="w-5 h-5 rounded bg-primary flex items-center justify-center">
          <span class="text-white text-[9px] font-bold">W</span>
        </div>
      </div>

      <div class="flex-1 flex flex-col items-center gap-1 pt-2 px-1 overflow-y-auto sidebar-scroll">
        <button
          v-for="rail in filteredRailsConfig" :key="rail.id"
          @click="clickRail(rail)"
          @mouseenter="onRailEnter(rail)"
          :title="rail.label"
          class="w-9 h-9 flex items-center justify-center rounded text-gray-400 hover:text-gray-600 dark:text-[#8e8e8e] dark:hover:text-[#d4d4d4] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent"
          :class="displayId === rail.id ? '!text-primary !bg-primary/10 dark:!bg-primary/20' : ''"
        >
          <AppIcon :name="rail.icon" size="16" />
        </button>
      </div>

      <div class="flex flex-col items-center gap-1 pb-2 pt-1.5 border-t border-gray-200 dark:border-[#2a2a2a] w-full px-1">
        <div v-if="canManageStaff" class="relative">
          <button @click="showInviteMenu = !showInviteMenu" title="Undang Staff" class="w-9 h-9 flex items-center justify-center rounded text-gray-400 hover:text-gray-600 dark:text-[#8e8e8e] dark:hover:text-[#d4d4d4] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
            <AppIcon name="user-plus" size="14" />
          </button>
          <div v-if="showInviteMenu" @click="showInviteMenu = false" class="fixed inset-0 z-40" />
          <div v-if="showInviteMenu" class="absolute left-full top-1/2 -translate-y-1/2 ml-2 w-36 bg-white dark:bg-[#181818] rounded-lg shadow-lg border border-gray-200 dark:border-[#2a2a2a] py-1 z-40">
            <button v-if="canInviteStaff" @click="fetchRoles(); showInviteDialog = true; showInviteMenu = false" class="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-gray-700 dark:text-[#a3a3a3] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
              <AppIcon name="send" size="12" /><span>Undang</span>
            </button>
            <button v-if="canViewStaff" @click="navigate({ route: '/setting/user-management/staff' }); showInviteMenu = false" class="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-gray-700 dark:text-[#a3a3a3] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
              <AppIcon name="users" size="12" /><span>Daftar Staff</span>
            </button>
          </div>
        </div>
        <button @click="navigate({ route: '/setting' })" title="Pengaturan" class="w-9 h-9 flex items-center justify-center rounded text-gray-400 hover:text-gray-600 dark:text-[#8e8e8e] dark:hover:text-[#d4d4d4] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
          <AppIcon name="settings" size="14" />
        </button>
        <button @click="toggleDark" :title="isDark ? 'Terang' : 'Gelap'" class="w-9 h-9 flex items-center justify-center rounded text-gray-400 hover:text-gray-600 dark:text-[#8e8e8e] dark:hover:text-[#d4d4d4] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
          <AppIcon :name="isDark ? 'sun' : 'moon'" size="14" />
        </button>
        <button @click="auth.logout()" title="Keluar" class="w-9 h-9 flex items-center justify-center rounded text-gray-400 hover:text-red-500 dark:text-[#8e8e8e] dark:hover:text-red-400 hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
          <AppIcon name="log-out" size="14" />
        </button>
      </div>
    </div>

    <!-- PANEL -->
    <div
      v-if="panelAlwaysVisible && (!collapsed || mobileOpen)"
      class="h-full flex flex-col border-r border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#181818] relative"
      :style="{ width: panelWidth + 'px' }"
    >
      <div class="h-12 flex items-center gap-2 px-3 border-b border-gray-200 dark:border-[#2a2a2a] flex-shrink-0">
        <div class="flex-1 min-w-0">
          <p class="text-sm font-semibold text-gray-900 dark:text-[#d4d4d4] truncate">{{ currentRail?.label || 'Menu' }}</p>
        </div>
        <button @click="$emit('toggle')" class="p-1.5 rounded text-gray-400 hover:text-gray-600 dark:text-[#8e8e8e] dark:hover:text-[#d4d4d4] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
          <AppIcon name="chevrons-left" size="14" />
        </button>
      </div>

      <div class="flex-1 overflow-y-auto overflow-x-hidden sidebar-scroll px-2 py-3">
        <div v-if="currentRail?.type === 'map'" class="space-y-2 px-2">
          <!-- Level 2: list data dalam module (layar kecil) -->
          <div v-if="mapListModule && isSmallScreen" class="space-y-1">
            <button @click="mapListModule = null" class="w-full flex items-center gap-1.5 px-1 py-1 rounded text-[11px] font-semibold text-gray-700 dark:text-zinc-300 hover:text-primary hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-none bg-transparent text-left">
              <AppIcon name="arrow-left" size="12" /> Kembali ke list module
            </button>
            <div class="flex items-center gap-2 px-1">
              <AppIcon :name="mapListModule.icon" size="13" :color="mapListModule.color" />
              <span class="text-[10px] font-bold uppercase tracking-wider" :style="{ color: mapListModule.color }">{{ mapListModule.name }} ({{ moduleListItems.length }})</span>
            </div>
            <div class="space-y-1" style="max-height:400px;overflow-y:auto;">
              <div v-if="moduleListItems.length === 0" class="px-2 py-2 text-[10px] text-gray-500 dark:text-[#878787] italic">Belum ada data</div>
              <div v-for="item in moduleListItems" :key="item.id" @click="selectFromPanel(item)"
                class="flex items-center gap-2 px-2 py-1.5 rounded text-xs hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer">
                <AppIcon :name="mapListModule.icon" size="13" :color="mapListModule.color" />
                <span class="truncate flex-1 text-gray-700 dark:text-zinc-300 font-medium">{{ item.name }}</span>
                <span class="text-[10px] text-gray-400 dark:text-zinc-500 flex-shrink-0">{{ item.portAvailable || item.totalPort || '' }}</span>
              </div>
            </div>
          </div>

          <!-- Level 1: daftar module -->
          <template v-if="!(mapListModule && isSmallScreen)">
            <div class="flex items-center justify-between mb-1">
              <span class="text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">Map Modules</span>
              <button @click="openCustomModuleDialog" class="p-0.5 rounded text-gray-400 hover:text-gray-600 dark:hover:text-white transition-colors cursor-pointer border-none bg-transparent">
                <AppIcon name="plus" size="12" />
              </button>
            </div>
            <div v-if="openMenuModule" class="fixed inset-0 z-[9998]" @click="closeModuleMenu"></div>
            <div class="space-y-1" style="max-height:400px;overflow-y:auto;">
              <div v-for="mod in allMapModules" :key="mod.name" @click="openModuleList(mod)" class="flex items-center gap-2 px-2 py-1.5 rounded text-xs hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer group">
                <AppIcon :name="mod.icon" size="13" :color="mod.color" />
                <span class="truncate flex-1 text-gray-700 dark:text-zinc-300 font-medium">{{ mod.name }}</span>
                <span class="text-[10px] text-gray-400 dark:text-zinc-500 flex-shrink-0">{{ getMapModuleCount(mod.type) }}</span>
                <div>
                  <button @click.stop="toggleModuleMenu(mod.name, $event)" class="p-0.5 rounded text-gray-400 hover:text-gray-600 dark:hover:text-white transition-colors cursor-pointer border-none bg-transparent">
                    <AppIcon name="more-horizontal" size="13" />
                  </button>
                </div>
              </div>
            </div>
          </template>
        </div>
        <div v-else-if="currentRail?.pages?.length > 0" class="space-y-0.5">
          <button
            v-for="page in currentRail.pages" :key="page.route || page.name"
            @click="navigate(page)"
            class="panel-item sidebar-item flex items-center text-gray-700 dark:text-[#a3a3a3] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent"
            :class="isRouteMatch(page) ? 'sidebar-item-active text-primary' : ''"
          >
            <AppIcon :name="page.icon" size="14" class="flex-shrink-0" :class="isRouteMatch(page) ? 'text-primary' : 'text-gray-400 dark:text-[#8e8e8e]'" />
            <span class="truncate flex-1 text-left font-medium">{{ page.name }}</span>
            <span
              v-if="page.route === '/task' && taskStore.unreadCount > 0"
              class="ml-auto min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold leading-[18px] text-center flex-shrink-0"
            >{{ taskStore.unreadCount > 99 ? '99+' : taskStore.unreadCount }}</span>
          </button>

          <!-- Daftar Grup Tugas -->
          <template v-if="currentRail.id === 'task'">
            <div class="mt-3 mb-1 border-t border-gray-200 dark:border-[#2a2a2a]" />
            <div class="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 px-2 pt-2 pb-1">
              <span>Grup Tugas</span>
              <button
                v-if="auth.hasPermission('vendor_task_manajement_create')"
                @click="openAddTaskGroup"
                class="p-0.5 rounded text-gray-400 dark:text-zinc-500 hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer border-0 bg-transparent"
                title="Tambah grup"
              >
                <AppIcon name="plus" size="13" />
              </button>
            </div>
            <div v-if="taskStore.groups.length" class="max-h-56 overflow-y-auto pr-0.5 space-y-0.5">
              <div
                v-for="g in taskStore.groups" :key="g.id"
                @click="selectTaskGroup(g)"
                class="group flex items-center gap-2 px-2 py-1.5 rounded text-xs transition-colors cursor-pointer text-left"
                :class="taskStore.selectedGroupId === g.id
                  ? 'bg-primary/10 text-primary font-medium'
                  : 'text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-white/5'"
              >
                <AppIcon :name="g.icon || 'layers'" size="13" class="flex-shrink-0" :class="taskStore.selectedGroupId === g.id ? 'text-primary' : 'text-gray-400 dark:text-zinc-500'" />
                <span class="truncate flex-1">{{ g.title }}</span>
                <span class="text-[10px] text-gray-400 dark:text-zinc-500 flex-shrink-0">{{ g.taskCount ?? 0 }}</span>
                <button
                  v-if="auth.hasPermission('vendor_task_manajement_update') || auth.hasPermission('vendor_task_manajement_delete')"
                  @click.stop="toggleTaskGroupMenu(g.id, $event)"
                  class="p-0.5 rounded text-gray-400 dark:text-zinc-500 hover:text-gray-600 dark:hover:text-zinc-300 transition-colors cursor-pointer border-0 bg-transparent flex-shrink-0"
                >
                  <AppIcon name="more-vertical" size="13" />
                </button>
              </div>
            </div>
            <p v-else class="px-2 py-1 text-[11px] text-gray-400 dark:text-zinc-500">Belum ada grup</p>
          </template>
        </div>

        <div v-else-if="currentRail?.type === 'workspace'" class="space-y-0.5">
          <!-- Modules (semua ditampilkan) -->
          <div v-if="availableModules.length > 0" class="mb-2">
            <div class="px-2 py-1">
              <span class="text-[9px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">Modul</span>
            </div>
            <button
              v-for="mod in availableModules" :key="mod.route || mod.name"
              @click="navigate(mod)"
              class="panel-item sidebar-item flex items-center text-gray-700 dark:text-[#a3a3a3] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent"
              :class="isRouteMatch(mod) ? 'sidebar-item-active text-primary' : ''"
            >
              <AppIcon :name="mod.icon" size="14" class="flex-shrink-0" :color="isRouteMatch(mod) ? '#769cfb' : mod.color" />
              <span class="truncate flex-1 text-left font-medium">{{ mod.name }}</span>
            </button>
          </div>
          <div v-if="availableModules.length === 0" class="py-6 text-center">
            <AppIcon name="inbox" size="24" class="text-gray-300 dark:text-[#555] mb-2 block mx-auto" />
            <p class="text-xs text-gray-400 dark:text-[#8e8e8e]">Belum ada module</p>
          </div>
        </div>

        <div v-else class="py-6 text-center">
          <p class="text-xs text-gray-400 dark:text-[#8e8e8e]">Tidak ada sub-menu</p>
        </div>

        <!-- Floating module menu -->
        <div v-if="openMenuModule" class="fixed bg-white dark:bg-[#222] rounded-lg shadow-lg border border-gray-200 dark:border-[#333] py-1 z-[9999] min-w-[120px]" :style="{ top: menuPosition.top + 'px', left: menuPosition.left + 'px' }">
          <template v-for="mod in allMapModules" :key="mod.name">
            <button v-if="openMenuModule === mod.name && mod.isCustom" @click="handleRemoveCustomModule(mod.name)" class="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors cursor-pointer border-none bg-transparent">
              <AppIcon name="trash-2" size="11" /> Hapus
            </button>
            <button v-if="openMenuModule === mod.name && mod.isCustom" @click="editCustomModule(mod); openMenuModule = null" class="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#333] transition-colors cursor-pointer border-none bg-transparent">
              <AppIcon name="pencil" size="11" /> Edit
            </button>
            <div v-if="openMenuModule === mod.name && !mod.isCustom" class="px-3 py-1.5 text-[10px] text-gray-400 italic">Module bawaan</div>
          </template>
        </div>
      </div>
      <div class="px-2 pb-3 flex-shrink-0">
        <div class="relative">
          <button @click="showCreateMenu = !showCreateMenu" class="w-full flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-primary hover:bg-primary/90 transition-colors cursor-pointer border-0">
            <AppIcon name="plus" size="12" /><span>Baru</span>
          </button>
          <div v-if="showCreateMenu" @click="showCreateMenu = false" class="fixed inset-0 z-10" />
          <div v-if="showCreateMenu" class="absolute left-0 right-0 bottom-full mb-1 bg-white dark:bg-[#181818] rounded-lg shadow-lg border border-gray-200 dark:border-[#2a2a2a] py-1 z-20">
            <button v-for="action in quickActions" :key="action.name" @click="navigate(action); showCreateMenu = false" class="popup-item flex items-center text-gray-700 dark:text-[#a3a3a3] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
              <AppIcon :name="action.icon" size="16" /><span class="text-xs">{{ action.name }}</span>
            </button>
          </div>
        </div>
      </div>

      <div class="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize group z-10" @mousedown="startResize">
        <div class="absolute inset-y-0 right-0 w-[3px] group-hover:bg-primary/40 dark:group-hover:bg-primary/60 transition-colors" />
      </div>
    </div>
  </aside>

  <Teleport to="body">
    <div v-if="showCustomModuleDialog" class="fixed inset-0 z-[9999] flex items-center justify-center p-2">
      <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-[#181818] rounded-lg shadow-xl border border-gray-200 dark:border-[#2a2a2a] w-full max-w-xs mx-4 overflow-hidden">
        <div class="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-[#2a2a2a]">
          <h2 class="text-sm font-semibold text-gray-900 dark:text-[#d4d4d4]">{{ editingModule ? 'Edit Module' : 'Buat Module Baru' }}</h2>
          <button @click="showCustomModuleDialog = false" class="p-1 rounded text-gray-400 hover:text-gray-600 dark:hover:text-[#d4d4d4] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
            <AppIcon name="x" size="14" />
          </button>
        </div>
        <div class="p-4 space-y-3">
          <div class="space-y-1">
            <label class="text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Nama Module</label>
            <input v-model="customModuleName" placeholder="Contoh: Tower A, GPON-01" class="w-full px-3 py-1.5 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-[#d4d4d4] placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-primary" @keyup.enter="createCustomModule" />
          </div>
          <div class="space-y-1">
            <label class="text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Ikon</label>
            <div class="flex gap-1 flex-wrap max-h-36 overflow-y-auto">
              <button v-for="ico in iconOptions" :key="ico" @click="customModuleIcon = ico" class="w-7 h-7 rounded flex items-center justify-center transition-colors cursor-pointer border" :class="customModuleIcon === ico ? 'bg-primary text-white border-primary' : 'bg-gray-50 dark:bg-[#222] text-gray-500 dark:text-zinc-400 border-gray-200 dark:border-[#444] hover:border-primary'">
                <AppIcon :name="ico" size="13" />
              </button>
            </div>
          </div>
          <div class="space-y-1">
            <label class="text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Warna</label>
            <div class="flex gap-1.5 flex-wrap">
              <button v-for="col in colorOptions" :key="col" @click="customModuleColor = col" class="w-6 h-6 rounded-full transition-transform border-2" :class="customModuleColor === col ? 'scale-125 border-white shadow-md' : 'border-transparent'" :style="{ backgroundColor: col }"></button>
            </div>
          </div>
          <div class="flex gap-2 pt-2">
            <button @click="showCustomModuleDialog = false" class="flex-1 px-3 py-1.5 rounded-lg text-xs font-medium text-gray-700 dark:text-[#a3a3a3] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">Batal</button>
            <button @click="createCustomModule" :disabled="!customModuleName.trim()" class="flex-1 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer border-0">{{ editingModule ? 'Simpan' : 'Buat Module' }}</button>
          </div>
        </div>
      </div>
    </div>
    <div v-if="showInviteDialog && canInviteStaff" class="fixed inset-0 z-[9995] flex items-center justify-center">
      <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-[#181818] rounded-lg shadow-xl border border-gray-200 dark:border-[#2a2a2a] w-[90%] max-w-sm mx-4 overflow-hidden">
        <div class="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-[#2a2a2a]">
          <h2 class="text-sm font-semibold text-gray-900 dark:text-[#d4d4d4]">Undang Staff</h2>
          <button @click="showInviteDialog = false" class="p-1 rounded text-gray-400 hover:text-gray-600 dark:hover:text-[#d4d4d4] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
            <AppIcon name="x" size="14" />
          </button>
        </div>
        <div class="p-4">
          <div class="flex flex-col gap-3">
            <div class="flex flex-col gap-1">
              <label class="text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Email</label>
              <input v-model="inviteEmail" type="email" placeholder="staff@email.com" class="w-full px-3 py-1.5 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-[#d4d4d4] placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition-colors" />
            </div>
            <div class="flex flex-col gap-1">
              <label class="text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Role</label>
              <div class="flex gap-2">
                <WSelect v-model="selectedRole" :options="roles" :option-label="(r) => r.name" :option-value="(r) => r" placeholder="Pilih Role" :disabled="loadingRoles" class="flex-1" />
                <button v-if="canViewRole" @click="openRolePage" title="Kelola Role" class="flex-shrink-0 p-1.5 rounded text-gray-400 hover:text-gray-600 dark:text-[#8e8e8e] dark:hover:text-[#d4d4d4] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
                  <AppIcon name="shield" size="14" />
                </button>
              </div>
            </div>
            <div class="flex gap-2 pt-2">
              <button @click="sendInvitation" :disabled="sendingInvite" class="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer border-0">
                <AppIcon v-if="sendingInvite" name="loader-2" size="12" class="animate-spin" />
                <span>Kirim Undangan</span>
              </button>
              <button @click="showInviteDialog = false" class="px-3 py-1.5 rounded-lg text-xs font-medium text-gray-700 dark:text-[#a3a3a3] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">Batal</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>

  <!-- MENU GRUP TUGAS (teleport ke body agar tidak terpotong scroll) -->
  <Teleport to="body">
    <template v-if="taskGroupMenu">
      <div class="fixed inset-0 z-[10000]" @click="closeTaskGroupMenu" @contextmenu.prevent="closeTaskGroupMenu" />
      <div
        class="fixed z-[10001] w-28 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg shadow-lg py-1"
        :style="{ top: taskGroupMenu.top + 'px', left: taskGroupMenu.left + 'px' }"
      >
        <button
          v-if="auth.hasPermission('vendor_task_manajement_update')"
          @click="editTaskGroup(taskGroupMenu.group)"
          class="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-gray-700 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-white/5 cursor-pointer border-0 bg-transparent text-left"
        >
          <AppIcon name="pencil" size="12" /> Edit
        </button>
        <button
          v-if="auth.hasPermission('vendor_task_manajement_delete')"
          @click="removeTaskGroup(taskGroupMenu.group)"
          class="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-red-500 hover:bg-red-500/10 cursor-pointer border-0 bg-transparent text-left"
        >
          <AppIcon name="trash-2" size="12" /> Hapus
        </button>
      </div>
    </template>
  </Teleport>
</template>

<style scoped>
.panel-item {
  width: 100%;
  justify-content: flex-start;
  gap: 0.625rem;
  padding: 0.5rem 0.625rem;
  border-radius: 0.5rem;
  font-size: 0.75rem;
}

.popup-item {
  width: 100%;
  justify-content: flex-start;
  gap: 0.625rem;
  padding: 0.5rem 0.75rem;
}

.sidebar-item-active {
  font-weight: 600;
}
</style>
