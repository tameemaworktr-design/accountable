export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];

/** Also read by public/mode.js, which runs before the app and can't import this. */
const SAVED_AS = "accountable-mode";

const device = window.matchMedia("(prefers-color-scheme: dark)");

function saved(): Theme {
  try {
    return THEMES.find((theme) => theme === localStorage.getItem(SAVED_AS)) ?? "light";
  } catch {
    return "light";
  }
}

let theme = saved();

function apply() {
  const dark = theme === "dark" || (theme === "system" && device.matches);
  if (dark) document.documentElement.dataset.mode = "dark";
  else delete document.documentElement.dataset.mode;
}

device.addEventListener("change", apply);

export const currentTheme = () => theme;

export function setTheme(chosen: Theme) {
  theme = chosen;
  apply();
  try {
    localStorage.setItem(SAVED_AS, chosen);
  } catch {
    // The browser blocks storage, so the choice lasts until the page is reloaded
  }
}
