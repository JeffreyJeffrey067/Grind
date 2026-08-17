/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ink: '#080808',
        panel: '#101012',
        panel2: '#161618',
        line: '#222226',
        muted: '#8a8a93',
        brand: {
          200: '#ddd6fe',
          300: '#c4b5fd',
          400: '#a78bfa',
          500: '#8b5cf6',
          600: '#7c3aed',
        },
        gold: '#facc15',
      },
      fontFamily: {
        display: ['Sora', 'Inter', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 24px -6px var(--tw-shadow-color)',
        'glow-brand': '0 0 32px -8px rgba(167, 139, 250, 0.55)',
      },
    },
  },
  plugins: [],
}