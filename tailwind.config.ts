/** Centralized Pharmacy Label & Thermal Receipt design tokens */
export default {
  theme: {
    extend: {
      colors: {
        paper: '#F4F1EA',
        ink: '#0B1F2A',
        surface: '#FFFFFF',
        'sem-green': '#06603A',
        'sem-yellow': '#FFD23F',
        'sem-red': '#B3141B',
        'sem-blue': '#0A3FB5',
      },
      fontFamily: {
        display: ['"Archivo Variable"', 'Archivo', 'sans-serif'],
        sans: ['"Atkinson Hyperlegible Next"', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      },
      borderRadius: {
        label: '6px',
      },
      boxShadow: {
        hard: '4px 4px 0 #0B1F2A',
      },
    },
  },
};
