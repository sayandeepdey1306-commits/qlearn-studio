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
        canvas: "rgb(var(--bg-rgb) / <alpha-value>)",
        rail: "rgb(var(--rail-rgb) / <alpha-value>)",
        surface: "rgb(var(--surface-rgb) / <alpha-value>)",
        subtle: "rgb(var(--subtle-rgb) / <alpha-value>)",
        elevated: "rgb(var(--elevated-rgb) / <alpha-value>)",
        ink: "var(--ink)",
        "ink-muted": "var(--ink-muted)",
        "ink-subtle": "var(--ink-subtle)",
        line: "var(--line)",
        "line-strong": "var(--line-strong)",
        accent: "rgb(var(--accent-rgb) / <alpha-value>)",
        "accent-hover": "var(--accent-hover)",
        "accent-soft": "var(--accent-soft)",
        "accent-fg": "var(--accent-fg)",
        highlight: "rgb(var(--highlight-rgb) / <alpha-value>)",
        "highlight-line": "var(--highlight-line)",
        "highlight-ink": "var(--highlight-ink)",
        gold: "rgb(var(--gold-rgb) / <alpha-value>)",
        "gold-soft": "var(--gold-soft)",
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
