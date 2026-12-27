/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx}"],
  theme: {
    extend: {
      // The app's surfaces, darkest first
      colors: {
        ink: { 950: "#080a0e", 900: "#0e1117", 800: "#151a22", 700: "#1d2430" },
      },
      fontFamily: {
        sans: ["var(--font-roboto)", "Roboto", "system-ui", "sans-serif"],
        mono: ["var(--font-roboto-mono)", "Roboto Mono", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
