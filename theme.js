(() => {
  const key = "nzbtfd-theme";
  const root = document.documentElement;

  function applyTheme(theme) {
    root.dataset.theme = theme === "dark" ? "dark" : "light";
  }

  let savedTheme = "light";
  try {
    savedTheme = localStorage.getItem(key) || "light";
  } catch (error) {}

  applyTheme(savedTheme);

  document.addEventListener("DOMContentLoaded", () => {
    const toggle = document.getElementById("darkModeToggle");
    if (!toggle) return;

    toggle.checked = root.dataset.theme === "dark";
    toggle.addEventListener("change", () => {
      const theme = toggle.checked ? "dark" : "light";
      applyTheme(theme);
      try {
        localStorage.setItem(key, theme);
      } catch (error) {}
    });
  });
})();