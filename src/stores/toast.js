import { defineStore } from "pinia"
import { ref } from "vue"

let toastId = 0

export const useToastStore = defineStore("toast", () => {
  const toasts = ref([])

  function add(severity, summary, detail, life = 3000) {
    const id = ++toastId
    toasts.value.push({ id, severity, summary, detail })
    setTimeout(() => remove(id), life)
  }

  function remove(id) {
    toasts.value = toasts.value.filter(t => t.id !== id)
  }

  function success(summary, detail, life) { add("success", summary, detail, life) }
  function error(summary, detail, life) { add("error", summary, detail, life) }
  function info(summary, detail, life) { add("info", summary, detail, life) }
  function warn(summary, detail, life) { add("warn", summary, detail, life) }

  return { toasts, add, remove, success, error, info, warn }
})
