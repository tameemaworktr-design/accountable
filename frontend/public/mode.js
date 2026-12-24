// Runs before the page is drawn, so that dark mode opens dark. src/lib/mode.ts saves the choice.
try {
  if (localStorage.getItem("accountable-mode") === "dark") document.documentElement.dataset.mode = "dark";
} catch {
  // The browser blocks storage, so the app stays in light mode
}
