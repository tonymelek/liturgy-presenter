/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        display: ['Cinzel', 'serif'],
        arabic: ['Amiri', 'serif'],
        coptic: ['"Noto Sans Coptic"', 'serif'],
      },
      colors: {
        liturgy: {
          gold: '#FACC15',
          amber: '#D97706',
          crimson: '#991B1B',
          parchment: '#FAF6EE',
          parchmentCard: '#FFFDF9',
          obsidian: '#0A0A0C',
          card: '#141418',
          borderDark: '#27272F',
          borderLight: '#E5DEC9'
        }
      }
    },
  },
  plugins: [],
}