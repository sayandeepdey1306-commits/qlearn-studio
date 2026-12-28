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
        sans: ["var(--font-inter)", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ["var(--font-inter)", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-inter)", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-plex-mono)", "IBM Plex Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      colors: {
        canvas: "var(--bg)",
        rail: "var(--rail)",
        surface: "var(--surface)",
        subtle: "var(--surface-subtle)",
        elevated: "var(--surface-elevated)",
        ink: "var(--ink)",
        "ink-muted": "var(--ink-muted)",
        "ink-subtle": "var(--ink-subtle)",
        line: "var(--line)",
        "line-strong": "var(--line-strong)",
        accent: "rgb(var(--accent-rgb) / <alpha-value>)",
        "accent-hover": "var(--accent-hover)",
        "accent-soft": "var(--accent-soft)",
        "accent-fg": "var(--accent-fg)",
        ok: "rgb(var(--ok-rgb) / <alpha-value>)",
        "ok-soft": "var(--ok-soft)",
        warn: "rgb(var(--warn-rgb) / <alpha-value>)",
        "warn-soft": "var(--warn-soft)",
        err: "rgb(var(--err-rgb) / <alpha-value>)",
        "err-soft": "var(--err-soft)",
        code: "var(--code-bg)",
        "code-fg": "rgb(var(--code-fg-rgb) / <alpha-value>)",
      },
    },
  },
  plugins: [],
};
export default config;
