/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        // Legacy names remain aliases while screens move onto the shared ramp.
        'ink-black': '#11181C',
        'dark-teal': '#124559',
        'air-force-blue': '#4E5A61',
        'ash-grey': '#636E75',
        'ash-grey-pale': '#EEF0F2',
        'beige': '#F6F7F8',
        'off-white': '#F6F7F8',
        'sage': '#EEF0F2',

        // Light neutral ramp (unslop system)
        canvas: '#F6F7F8',
        surface: '#FFFFFF',
        raised: '#EEF0F2',
        line: 'rgba(17, 24, 28, 0.08)',
        'line-strong': 'rgba(17, 24, 28, 0.14)',
        ink: '#11181C',
        'ink-secondary': '#4E5A61',
        'ink-muted': '#636E75',

        // Single brand accent
        accent: '#124559',
        'accent-hover': '#0E3747',
        'accent-soft': 'rgba(18, 69, 89, 0.08)',

        // Toned semantic colors
        positive: '#16803C',
        'positive-soft': 'rgba(22, 128, 60, 0.10)',
        danger: '#C62828',
        'danger-soft': 'rgba(198, 40, 40, 0.08)',
        'danger-line': 'rgba(198, 40, 40, 0.24)',
        live: '#DC2626',

        // Dark ink ramp (Stage Mode & active cue display)
        'stage-bg': '#0B0E11',
        'stage-surface': '#12171C',
        'stage-raised': '#1A2128',
        'stage-line': 'rgba(238, 240, 245, 0.10)',
        'stage-ink': '#EEF0F5',
        'stage-secondary': '#A3ADB8',
        'stage-muted': '#7E8996',
        'stage-danger': '#F06A6D',
      },
      transitionTimingFunction: {
        ui: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      boxShadow: {
        'panel': '0 8px 24px rgba(17, 24, 28, 0.06)',
        'subtle': '0 1px 2px rgba(17, 24, 28, 0.04)',
      },
    },
  },
  plugins: [],
}

