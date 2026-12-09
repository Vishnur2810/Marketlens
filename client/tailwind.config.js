/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Outfit"', '-apple-system', 'BlinkMacSystemFont', 'system-ui', 'sans-serif'],
        sans: ['"Outfit"', '-apple-system', 'BlinkMacSystemFont', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        obsidian: '#000000',
        pure: '#ffffff',
        stone: {
          100: '#f5f2f0',
          200: '#e5deda',
          300: '#cbc0bb',
          400: '#a99b93',
          500: '#84746a',
          600: '#68594e',
          700: '#524437',
          800: '#342b23',
          900: '#16120f',
        },
        brand: {
          50: '#f5f2f0',
          100: '#e5deda',
          200: '#cbc0bb',
          300: '#a99b93',
          500: '#524437',
          600: '#16120f',
          700: '#000000',
          900: '#000000',
        },
        slate: {
          50: '#f5f2f0',
          100: '#ebe5e1',
          200: '#d8cfc9',
          300: '#cbc0bb',
          400: '#9c8e86',
          500: '#75675e',
          600: '#524437',
          700: '#3a3027',
          800: '#211b16',
          900: '#0d0b09',
        },
      },
      boxShadow: {
        subtle: '0 4px 16px -4px rgba(0, 0, 0, 0.22)',
        elevated: '0 24px 56px -14px rgba(0, 0, 0, 0.38)',
        glass:
          '0 20px 48px -16px rgba(0, 0, 0, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.42), inset 0 -1px 0 rgba(255, 255, 255, 0.12)',
      },
    },
  },
  plugins: [],
};
