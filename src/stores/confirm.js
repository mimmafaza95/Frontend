import { defineStore } from "pinia"
import { ref } from "vue"

export const useConfirmStore = defineStore("confirm", () => {
  const state = ref({ visible: false, title: "", message: "", acceptLabel: "Ya", rejectLabel: "Batal", onAccept: null })

  function show(opts) {
    state.value = { visible: true, title: opts.title || "Konfirmasi", message: opts.message || "", acceptLabel: opts.acceptLabel || "Ya", rejectLabel: opts.rejectLabel || "Batal", onAccept: opts.onAccept || null }
  }

  function accept() {
    if (state.value.onAccept) state.value.onAccept()
    state.value.visible = false
  }

  function reject() {
    state.value.visible = false
  }

  return { state, show, accept, reject }
})
