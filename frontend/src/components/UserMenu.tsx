import { Check, LogOut, Monitor, Moon, Sun } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { useState } from "react";
import { toast } from "sonner";
import { currentTheme, setTheme, type Theme } from "../lib/mode";
import { signOut, useSession } from "../lib/session";

const THEMES = [
  { theme: "light", name: "Light", Icon: Sun },
  { theme: "dark", name: "Dark", Icon: Moon },
  { theme: "system", name: "System", Icon: Monitor },
] as const;

const item = "flex cursor-pointer items-center gap-3 rounded-[10px] px-3 py-2 data-highlighted:bg-badge";

async function leave() {
  try {
    await signOut();
  } catch {
    toast.error("Couldn't sign you out. Check your internet connection, then try again.");
  }
}

/** Opens from the initials: who is signed in, the theme and signing out. */
export function UserMenu() {
  const person = useSession();
  const [theme, showTheme] = useState(currentTheme);
  if (!person) return null;

  function choose(chosen: Theme) {
    setTheme(chosen);
    showTheme(chosen);
  }

  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        aria-label={`${person.initials}, your menu`}
        className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-midnight text-[14px] font-semibold text-white"
      >
        {person.initials}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="arrive z-30 w-[260px] rounded-[14px] bg-surface p-2 shadow-lifted focus:outline-none"
        >
          <div className="px-3 pt-1 pb-3">
            <p className="font-semibold break-words">{person.name}</p>
            {person.email !== person.name && <p className="text-small break-words text-quiet">{person.email}</p>}
          </div>
          <DropdownMenu.RadioGroup
            aria-label="Theme"
            value={theme}
            onValueChange={(chosen) => choose(chosen as Theme)}
            className="mb-2"
          >
            <DropdownMenu.Label className="px-3 pb-1 text-small font-semibold text-quiet">Theme</DropdownMenu.Label>
            {THEMES.map(({ theme: each, name, Icon }) => (
              <DropdownMenu.RadioItem key={each} value={each} className={item}>
                <Icon size={17} aria-hidden />
                {name}
                <DropdownMenu.ItemIndicator className="ml-auto">
                  <Check size={17} aria-hidden />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
          <DropdownMenu.Item onSelect={() => void leave()} className={item}>
            <LogOut size={17} aria-hidden />
            Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
