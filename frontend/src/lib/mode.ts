/** Also read by public/mode.js, which runs before the app and can't import this. */
const SAVED_AS = "accountable-mode";

export const isDark = () => document.documentElement.dataset.mode === "dark";

export function setDark(dark: boolean) {
  if (dark) document.documentElement.dataset.mode = "dark";
  else delete document.documentElement.dataset.mode;
  try {
    localStorage.setItem(SAVED_AS, dark ? "dark" : "light");
  } catch {
    // The browser blocks storage, so the choice lasts until the page is reloaded
  }
}
