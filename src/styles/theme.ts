/** Tokens de design da especificação — identidade minimalista e profissional. */
export const theme = {
  colors: {
    background: '#0B0E14',
    surface: '#151B26',
    surfaceHover: '#1B2333',
    border: '#232C3D',
    text: '#F1F5F9',
    textSecondary: '#94A3B8',
    up: '#00C985',
    down: '#F06472',
  },
  font: {
    family: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
  },
  ticker: {
    height: '52px',
  },
} as const;

export type Theme = typeof theme;
