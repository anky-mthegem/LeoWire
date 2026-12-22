/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Consolas', 'monospace'],
      },
      colors: {
        cad: {
          bg: 'var(--cad-bg)',
          panel: 'var(--cad-panel)',
          surface: 'var(--cad-surface)',
          border: 'var(--cad-border)',
          hover: 'var(--cad-hover)',
          accent: '#3b82f6',
          cyan: '#22d3ee',
          green: '#22c55e',
          amber: '#f59e0b',
          red: '#ef4444',
        },
      },
    },
  },
  plugins: [],
};
