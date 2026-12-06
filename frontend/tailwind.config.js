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
          50: "#EEF7FE",
          100: "#D9EEFC",
          200: "#B8DFFA",
          300: "#7CC2F4",
          400: "#3BA3F5",
          500: "#1E8EE8",
          600: "#1573C6",
          700: "#125B9E",
          800: "#134B80",
          900: "#153D66",
          950: "#0B2440",
        },
        paper: {
          50: "#FAFAF8",
          100: "#F5F5F3",
          200: "#ECECE8",
          300: "#E0E0DA",
        },
        ink: {
          950: "#161615",
          900: "#1F1F1E",
          800: "#2E2E2C",
          600: "#575753",
          500: "#6E6E6A",
          400: "#8C8C87",
        },
        navy: {
          800: "#1E2433",
          900: "#141822",
          950: "#0B0E15",
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ['"IBM Plex Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      borderRadius: {
        lg: "0.5rem",
        xl: "0.625rem",
        "2xl": "0.875rem",
        "3xl": "1.25rem",
      },
      boxShadow: {
        card: "0 1px 2px rgba(22, 22, 21, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.85)",
        elevated: "0 18px 44px -12px rgba(22, 22, 21, 0.14), 0 1px 3px rgba(22, 22, 21, 0.05)",
        glow: "0 0 64px -10px rgba(30, 142, 232, 0.45)",
      },
    },
  },
  plugins: [require("@tailwindcss/forms")],
};
