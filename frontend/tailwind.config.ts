import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", '"IBM Plex Sans"', "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", '"JetBrains Mono"', "ui-monospace", "monospace"],
      },
      colors: {
        violet: {
          50: "#eff0fa",
          100: "#dfe1f6",
          200: "#c0c3ed",
          300: "#9a9fe0",
          400: "#7176cf",
          500: "#5156be",
          600: "#464aad",
          700: "#3a3e94",
          800: "#303377",
          900: "#282b62",
        },
        mint: {
          50: "#effcf6",
          100: "#d8f8ea",
          200: "#b3efd6",
          500: "#2ab57d",
          600: "#229466",
          700: "#1f845b",
        },
      },
    },
  },
  plugins: [],
};

export default config;
