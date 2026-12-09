import { useState } from 'react';

interface CompanyLogoProps {
  name: string;
  websiteUrl?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<CompanyLogoProps['size']>, string> = {
  xs: 'w-5 h-5 rounded-md p-0.5 text-[9px]',
  sm: 'w-7 h-7 rounded-lg p-1 text-[10px]',
  md: 'w-10 h-10 rounded-xl p-1.5 text-xs',
  lg: 'w-12 h-12 rounded-xl p-1.5 text-sm',
};

const MONOGRAM_PALETTES = [
  'bg-[#7C5CFF] text-white',
  'bg-[#0284C7] text-white',
  'bg-[#15803D] text-white',
  'bg-[#C2410C] text-white',
  'bg-[#4F46E5] text-white',
  'bg-[#0F766E] text-white',
];

function extractHostname(websiteUrl?: string | null): string | null {
  if (!websiteUrl) return null;
  try {
    const normalized = /^https?:\/\//i.test(websiteUrl) ? websiteUrl : `https://${websiteUrl}`;
    const host = new URL(normalized).hostname.replace(/^www\./i, '').trim().toLowerCase();
    if (!host || host === 'localhost' || host.endsWith('.example') || host.endsWith('.test') || host.includes('example.com')) {
      return null;
    }
    return host;
  } catch {
    return null;
  }
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || 'CO';
}

function getPaletteIndex(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return hash % MONOGRAM_PALETTES.length;
}

export function CompanyLogo({ name, websiteUrl, size = 'md', className = '' }: CompanyLogoProps) {
  const hostname = extractHostname(websiteUrl);
  const [stage, setStage] = useState<'google' | 'ddg' | 'fallback'>(hostname ? 'google' : 'fallback');

  const sizeClass = SIZE_CLASSES[size];

  if (hostname && stage !== 'fallback') {
    const src =
      stage === 'google'
        ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=128`
        : `https://icons.duckduckgo.com/ip3/${encodeURIComponent(hostname)}.ico`;

    return (
      <span
        className={`company-logo-plate inline-flex items-center justify-center shrink-0 bg-white border border-black/10 shadow-subtle overflow-hidden ${sizeClass} ${className}`}
        title={name}
      >
        <img
          src={src}
          alt={`${name} logo`}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-contain"
          onError={() => setStage((prev) => (prev === 'google' ? 'ddg' : 'fallback'))}
        />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 font-mono font-semibold tracking-tight select-none force-white shadow-subtle ${MONOGRAM_PALETTES[getPaletteIndex(name)]} ${sizeClass} ${className}`}
      title={name}
      aria-label={`${name} monogram`}
    >
      {getInitials(name)}
    </span>
  );
}
