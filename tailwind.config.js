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
      },
      fontFamily: {
        display: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 24px -6px var(--tw-shadow-color)',
      },
    },
  },
  plugins: [],
}