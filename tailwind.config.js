/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Warna dashboard industrial premium
        brand: {
          dark: '#09090b',     /* Zinc 950 */
          card: '#18181b',     /* Zinc 900 */
          border: '#27272a',   /* Zinc 800 */
          accent: '#3b82f6',   /* Blue 500 */
        }
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      }
    },
  },
  plugins: [],
}