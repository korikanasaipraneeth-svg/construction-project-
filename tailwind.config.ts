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
      colors: {
        navy: {
          950: "#040B15",
          900: "#06101E",
          800: "#0B1F3A",
          700: "#132D52",
          600: "#1D3F70",
        },
        gold: {
          300: "#F5E3A1",
          400: "#E6C864",
          500: "#D4A72C",
          600: "#B88E1E",
          700: "#916F13",
        },
        charcoal: "#111827",
        slate: {
          50: "#F8FAFC",
          100: "#F1F5F9",
          200: "#E2E8F0",
          400: "#94A3B8",
          500: "#64748B",
          600: "#475569",
          700: "#334155",
          800: "#1E293B",
          900: "#0F172A",
        },
        teal: {
          500: "#0F9D8A",
          600: "#0B7F6F",
        },
      },
      fontFamily: {
        lucida: ["'Lucida Calligraphy'", "'Lucida Handwriting'", "'Italianno'", "'Cormorant Garamond'", "cursive", "serif"],
        "lucida-bright": ["'Lucida Bright'", "'Lucida Calligraphy'", "Georgia", "serif"],
        "lucida-sans": ["'Lucida Sans'", "'Lucida Grande'", "var(--font-inter)", "sans-serif"],
        sans: ["'Lucida Sans'", "var(--font-inter)", "Inter", "system-ui", "sans-serif"],
        heading: ["'Lucida Calligraphy'", "'Lucida Bright'", "Georgia", "serif"],
        serif: ["'Lucida Calligraphy'", "'Cormorant Garamond'", "Georgia", "serif"],
        script: ["'Lucida Calligraphy'", "'Great Vibes'", "cursive"],
      },
      boxShadow: {
        glass: "0 8px 32px 0 rgba(0, 0, 0, 0.25)",
        "glass-gold": "0 8px 32px 0 rgba(212, 167, 44, 0.2)",
        "elevation-1": "0 4px 20px -2px rgba(11, 31, 58, 0.08)",
        "elevation-2": "0 12px 36px -4px rgba(11, 31, 58, 0.16)",
        "elevation-3": "0 24px 64px -8px rgba(11, 31, 58, 0.24)",
      },
      animation: {
        "shimmer": "shimmer 2.5s ease infinite",
        "pulse-subtle": "pulseSubtle 4s ease-in-out infinite",
        "float": "float 6s ease-in-out infinite",
      },
      keyframes: {
        shimmer: {
          "0%": { backgroundPosition: "200% 0" },
          "100%": { backgroundPosition: "-200% 0" },
        },
        pulseSubtle: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.85" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-8px)" },
        },
      },
    },
  },
  plugins: [],
};
export default config;
