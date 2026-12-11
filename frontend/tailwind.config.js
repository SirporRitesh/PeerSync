// Tailwind v3 is used only by the landing page and React Bits. Preflight stays off so it can't fight MUI's CssBaseline.
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/pages/landing/**/*.{js,jsx}', './src/components/reactbits/**/*.{js,jsx}'],
  corePlugins: { preflight: false },
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#0B1D3A', 2: '#1D2F4F', muted: '#51607A' },
        brand: { DEFAULT: '#5B7CF0', strong: '#4A67E0' },
        sky: { glow: '#8FD5F1', soft: '#E0F2FE', DEFAULT: '#38BDF8' },
        rim: '#D2DAFF',
        dot: '#2FE0D0',
        panel: '#0B1D3A',
        midnight: '#070D19',
        alabaster: '#F8FAFC',
        line: '#E2E8F0',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans Variable"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono Variable"', 'ui-monospace', 'monospace'],
      },
      transitionTimingFunction: { halden: 'cubic-bezier(.22,.7,.2,1)' },
    },
  },
  plugins: [],
};
