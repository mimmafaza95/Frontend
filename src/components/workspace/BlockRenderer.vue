<script setup>
import NotesBlock from "./blocks/NotesBlock.vue";
import StatsBlock from "./blocks/StatsBlock.vue";
import LinksBlock from "./blocks/LinksBlock.vue";
import EmbedBlock from "./blocks/EmbedBlock.vue";
import ListBlock from "./blocks/ListBlock.vue";

defineProps({ block: Object });
const emit = defineEmits(["update"]);

const blockComponents = { notes: NotesBlock, stat: StatsBlock, link: LinksBlock, embed: EmbedBlock, list: ListBlock };
</script>

<template>
  <component :is="blockComponents[block?.type]" :block="block" @update="emit('update', $event)" />
</template>
