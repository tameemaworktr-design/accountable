import { Moon, Sun } from "lucide-react";
import { useState } from "react";
import { isDark, setDark } from "../lib/mode";

export function ModeToggle() {
  const [dark, showDark] = useState(isDark);
  const Icon = dark ? Sun : Moon;

  function toggle() {
    setDark(!dark);
    showDark(!dark);
  }

  return (
    <button
      type="button"
      aria-label="Dark mode"
      aria-pressed={dark}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={toggle}
      className="-my-1 inline-flex size-8 items-center justify-center rounded-lg hover:bg-white/8"
    >
      <Icon size={18} aria-hidden />
    </button>
  );
}
