<script setup>
</script>

<template>
  <div class="max-w-5xl mx-auto space-y-4 py-4 px-4">
    <div>
      <h1 class="text-sm font-bold text-gray-900 dark:text-white">Manajemen Akses</h1>
      <p class="text-[10px] text-gray-500 dark:text-[#8e8e8e]">Kelola staff dan hak akses pengguna</p>
    </div>

    <div class="border-b border-gray-200 dark:border-[#2a2a2a]">
      <nav class="flex gap-0 -mb-px">
        <button @click="$router.push('/setting/user-management/staff')"
          class="px-4 py-2 text-xs font-medium border-b-2 transition-colors"
          :class="$route.path === '/setting/user-management/staff' ? 'border-primary text-primary' : 'border-transparent text-gray-500 dark:text-[#8e8e8e] hover:text-gray-700 dark:hover:text-[#a3a3a3]'">
          <WikuIcon name="users" size="13" class="inline mr-1.5" />Staff
        </button>
        <button @click="$router.push('/setting/user-management/role')"
          class="px-4 py-2 text-xs font-medium border-b-2 transition-colors"
          :class="$route.path === '/setting/user-management/role' ? 'border-primary text-primary' : 'border-transparent text-gray-500 dark:text-[#8e8e8e] hover:text-gray-700 dark:hover:text-[#a3a3a3]'">
          <WikuIcon name="shield" size="13" class="inline mr-1.5" />Role
        </button>
      </nav>
    </div>

    <router-view />
  </div>
</template>
