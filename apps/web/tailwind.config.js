/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eefaf7',
          100: '#d4f3ea',
          600: '#0d7a64',
          700: '#0a5e4d',
          800: '#084b3e',
        },
      },
    },
  },
  plugins: [],
};
