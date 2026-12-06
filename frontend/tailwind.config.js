/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#EEF1FC",
          100: "#E0E5FA",
          200: "#D3D9F4",
          300: "#B1BCEB",
          400: "#7F90DF",
          500: "#5066D2",
          600: "#4357BE",
          700: "#3647A3",
          800: "#28357D",
          900: "#1A1A2E",
          950: "#0B0F1F",
        },
        navy: {
          800: "#222540",
          900: "#1A1A2E",
          950: "#0B0F1F",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      borderRadius: {
        xl: "0.75rem",
        "2xl": "1rem",
        "3xl": "1.25rem",
      },
      boxShadow: {
        card: "0 1px 2px 0 rgba(15, 23, 42, 0.04)",
        elevated: "0 12px 32px -8px rgba(11, 15, 31, 0.14)",
        glow: "0 0 60px -12px rgba(80, 102, 210, 0.45)",
      },
    },
  },
  plugins: [require("@tailwindcss/forms")],
};
