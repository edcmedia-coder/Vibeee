import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica", "Arial", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      colors: {
        ink: {
          50: "#f7f7f8",
          100: "#ebebef",
          200: "#d1d1da",
          300: "#a8a8b8",
          400: "#7a7a8e",
          500: "#555568",
          600: "#3b3b4c",
          700: "#262636",
          800: "#17172a",
          900: "#0b0b1a",
          950: "#050510",
        },
      },
    },
  },
  plugins: [],
};

export default config;
