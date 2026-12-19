import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        background: "var(--theme-bg)",
        foreground: "var(--theme-ink)",
        surface: "var(--theme-surface)",
        "surface-subtle": "var(--theme-bg-subtle)",
        "surface-elevated": "var(--theme-surface-elevated)",
        ink: "var(--theme-ink)",
        "ink-muted": "var(--theme-ink-muted)",
        edge: "var(--theme-border)",
        "edge-strong": "var(--theme-border-strong)",
        primary: "var(--theme-primary)",
        "primary-soft": "var(--theme-primary-soft)",
        "primary-ink": "var(--theme-primary-ink)",
        accent: "var(--theme-accent)",
        "accent-soft": "var(--theme-accent-soft)",
        "accent-ink": "var(--theme-accent-ink)",
      },
    },
  },
};

export default config;
