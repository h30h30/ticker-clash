import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["var(--font-cinzel)", "Georgia", "serif"],
        sans: ["var(--font-space)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
      colors: {
        felt: {
          950: "#05110d",
          900: "#0a2019",
          800: "#0f2e24",
          700: "#153d30",
        },
        walnut: {
          950: "#140b06",
          900: "#22130b",
          800: "#351e12",
          700: "#4c2c1b",
        },
        brass: {
          200: "#f7e3a8",
          300: "#ebd07f",
          400: "#d9b355",
          500: "#c09333",
          600: "#916b1f",
          700: "#634712",
        },
      },
      boxShadow: {
        "table-inset": "inset 0 0 80px rgba(0, 0, 0, 0.78), inset 0 2px 24px rgba(0, 0, 0, 0.55)",
        "card-rest": "0 14px 28px -8px rgba(0, 0, 0, 0.75), 0 4px 10px rgba(0, 0, 0, 0.45)",
        "card-lift": "0 28px 46px -10px rgba(0, 0, 0, 0.88), 0 0 22px rgba(217, 179, 85, 0.35)",
        "brass-glow": "0 0 24px rgba(217, 179, 85, 0.4), inset 0 1px 0 rgba(255, 240, 190, 0.55)",
      },
    },
  },
  plugins: [],
};

export default config;
