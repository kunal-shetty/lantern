import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ["var(--font-jakarta)", "sans-serif"],
        body: ["var(--font-inter)", "sans-serif"],
      },
      colors: {
        // Lantern brand colors
        flame: {
          50:  "#fff8f0",
          100: "#ffe8cc",
          200: "#ffcc99",
          300: "#ffaa55",
          400: "#ff8822",
          500: "#FF6B2B",  // primary flame
          600: "#e05500",
          700: "#b84400",
          800: "#8a3300",
          900: "#5c2200",
        },
        ember: {
          300: "#FFE680",
          400: "#FFD166",  // secondary glow
          500: "#FFC233",
        },
        void: {
          50:  "#f0f0ff",
          100: "#e0e0ff",
          200: "#b8b8f0",
          300: "#8080c8",
          400: "#4040a0",
          500: "#141420",  // card background
          600: "#0f0f18",
          700: "#0a0a10",
          800: "#080808",
          900: "#08080F",  // page background
          950: "#04040a",
        },
        // Semantic tokens
        background: "var(--background)",
        foreground: "var(--foreground)",
        card: {
          DEFAULT: "var(--card)",
          foreground: "var(--card-foreground)",
        },
        popover: {
          DEFAULT: "var(--popover)",
          foreground: "var(--popover-foreground)",
        },
        primary: {
          DEFAULT: "var(--primary)",
          foreground: "var(--primary-foreground)",
        },
        secondary: {
          DEFAULT: "var(--secondary)",
          foreground: "var(--secondary-foreground)",
        },
        muted: {
          DEFAULT: "var(--muted)",
          foreground: "var(--muted-foreground)",
        },
        accent: {
          DEFAULT: "var(--accent)",
          foreground: "var(--accent-foreground)",
        },
        destructive: {
          DEFAULT: "var(--destructive)",
          foreground: "var(--destructive-foreground)",
        },
        border: "var(--border)",
        input: "var(--input)",
        ring: "var(--ring)",
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      backgroundImage: {
        "flame-gradient": "linear-gradient(135deg, #FF6B2B, #FFD166)",
        "flame-gradient-v": "linear-gradient(180deg, #FF6B2B, #FFD166)",
        "void-gradient": "linear-gradient(180deg, #08080F 0%, #141420 100%)",
        "glow-radial": "radial-gradient(ellipse at center, rgba(255,107,43,0.15) 0%, transparent 70%)",
      },
      keyframes: {
        "flicker": {
          "0%, 100%": { opacity: "1", transform: "scale(1)" },
          "50%": { opacity: "0.85", transform: "scale(0.98)" },
        },
        "glow-pulse": {
          "0%, 100%": { boxShadow: "0 0 20px rgba(255,107,43,0.3), 0 0 60px rgba(255,107,43,0.1)" },
          "50%": { boxShadow: "0 0 40px rgba(255,107,43,0.5), 0 0 80px rgba(255,107,43,0.2)" },
        },
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(20px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "shimmer": {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
      animation: {
        "flicker": "flicker 3s ease-in-out infinite",
        "glow-pulse": "glow-pulse 2s ease-in-out infinite",
        "fade-up": "fade-up 0.5s ease-out forwards",
        "shimmer": "shimmer 2s linear infinite",
      },
      boxShadow: {
        "flame": "0 0 30px rgba(255, 107, 43, 0.4), 0 0 60px rgba(255, 107, 43, 0.15)",
        "flame-lg": "0 0 60px rgba(255, 107, 43, 0.5), 0 0 120px rgba(255, 107, 43, 0.2)",
        "card": "0 1px 3px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.05)",
        "card-hover": "0 8px 32px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,107,43,0.2)",
      },
    },
  },
  plugins: [],
};

export default config;
