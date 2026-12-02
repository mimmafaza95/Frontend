<script setup>
import { onMounted, watch } from "vue";
import { RouterView } from "vue-router";
import WToast from "@/components/ui/WToast.vue";
import WConfirm from "@/components/ui/WConfirm.vue";
import { useBrandingStore } from "@/store/branding";

const branding = useBrandingStore();

onMounted(() => branding.init());

watch(() => branding.name, () => branding.applyHead());
watch(() => branding.logo, () => branding.applyHead());
</script>

<template>
  <WToast />
  <WConfirm />
  <RouterView />
</template>
