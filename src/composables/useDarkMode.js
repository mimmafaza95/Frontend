import { ref, onMounted, onUnmounted } from "vue";

export function useDarkMode() {
  const isDark = ref(document.documentElement.classList.contains("dark"));

  function toggle() {
    isDark.value = !isDark.value;
    document.documentElement.classList.toggle("dark", isDark.value);
    localStorage.setItem("darkMode", isDark.value);
  }

  onMounted(() => {
    const saved = localStorage.getItem("darkMode");
    if (saved !== null) {
      isDark.value = saved === "true";
      document.documentElement.classList.toggle("dark", isDark.value);
    }
  });

  return { isDark, toggle };
}
