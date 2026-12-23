import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          bg: '#050811',
          surface: '#0a0f1d',
          card: '#111827',
          purple: '#7c3aed',
          cyan: '#22d3ee',
        },
      },
    },
  },
  plugins: [],
};

export default config;
