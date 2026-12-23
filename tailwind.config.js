
/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
    "./*.{js,ts,jsx,tsx}"
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["'PT Bold Heading'", "var(--app-font-family)", "Cairo", "Tajawal", "sans-serif"],
        cairo: ["'PT Bold Heading'", "Cairo", "sans-serif"],
      },
    },
  },
  plugins: [],
}
