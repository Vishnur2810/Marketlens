import { Contrast, Moon, Sun } from 'lucide-react';

export type ThemeMode = 'light' | 'umber' | 'dark';

interface ThemeToggleProps {
  theme: ThemeMode;
  onChange: (next: ThemeMode) => void;
}

const MODES: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
  { id: 'light', label: 'Light mode', icon: Sun },
  { id: 'umber', label: 'Umber ambient mode', icon: Contrast },
  { id: 'dark', label: 'Obsidian dark mode', icon: Moon },
];

export function ThemeToggle({ theme, onChange }: ThemeToggleProps) {
  const activeIndex = MODES.findIndex((m) => m.id === theme);
  const translateX = activeIndex === 0 ? 'translate-x-0' : activeIndex === 1 ? 'translate-x-[32px]' : 'translate-x-[64px]';

  const thumbGlow =
    theme === 'light'
      ? 'bg-white text-black shadow-[0_0_16px_rgba(255,255,255,0.85),0_4px_12px_rgba(0,0,0,0.16)] border-white'
      : theme === 'umber'
        ? 'bg-[#CBC0BB]/90 text-[#1A1511] shadow-[0_0_14px_rgba(203,192,187,0.45),0_4px_12px_rgba(0,0,0,0.35)] border-white/60'
        : 'bg-[#E5DEC9] text-[#14110E] shadow-[0_0_18px_rgba(229,222,201,0.55),0_4px_14px_rgba(0,0,0,0.65)] border-white/70';

  return (
    <div
      className="relative inline-flex items-center p-1 rounded-xl theme-switch-track select-none"
      role="radiogroup"
      aria-label="Appearance theme"
    >
      {/* Sliding tactile glass thumb */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-1 top-1 w-7 h-7 rounded-lg border transition-all duration-300 ease-[cubic-bezier(0.34,1.45,0.64,1)] ${translateX} ${thumbGlow}`}
      />

      {MODES.map(({ id, label, icon: Icon }) => {
        const active = theme === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            onClick={() => onChange(id)}
            className={`relative z-10 w-7 h-7 mx-[2px] first:ml-0 last:mr-0 rounded-lg flex items-center justify-center transition-colors duration-200 ${
              active
                ? 'text-black'
                : 'text-white/65 hover:text-white theme-light-muted'
            }`}
          >
            <Icon className="w-3.5 h-3.5" strokeWidth={active ? 2.2 : 1.8} />
          </button>
        );
      })}
    </div>
  );
}
