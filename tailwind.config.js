/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{html,ts}"],
  darkMode: 'class',
  theme: {
    extend: {
      spacing: { sidebar: '15rem' },
      colors: {
        accent: '#3DB8FF',
        'accent-dark': '#1AA0E8',
        'accent-light': '#7DD3FC',
        'accent-dim': 'rgba(61,184,255,0.12)',
        // Warm "record" tone — reserved for achievements, PRs, streaks, celebration.
        gold: '#F0B429',
        'gold-dim': 'rgba(240,180,41,0.12)',
        success: '#2DA44E',
        'success-dim': 'rgba(45,164,78,0.12)',
        warning: '#E3A008',
        'warning-dim': 'rgba(227,160,8,0.12)',
        danger: '#CF222E',
        'danger-dim': 'rgba(207,34,46,0.12)',
        muscle: {
          chest: { bg: 'rgba(207,34,46,0.12)', text: '#FF7B7B' },
          back:  { bg: 'rgba(130,80,255,0.12)', text: '#B794F4' },
          legs:  { bg: 'rgba(61,184,255,0.12)', text: '#7DD3FC' },
          arms:  { bg: 'rgba(227,160,8,0.12)',  text: '#F6C90E' },
          delts: { bg: 'rgba(45,164,78,0.12)',  text: '#56D364' },
          abs:   { bg: 'rgba(61,184,255,0.08)', text: '#3DB8FF' },
        },
      },
      fontFamily: {
        display: ['Archivo', 'system-ui', 'sans-serif'],
        sans:    ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono:    ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      letterSpacing: {
        tightest: '-0.03em',
      },
      boxShadow: {
        'card':       '0 1px 2px rgba(0,0,0,0.28)',
        'card-hover': '0 8px 28px -6px rgba(0,0,0,0.45)',
        'lift':       '0 16px 48px -12px rgba(0,0,0,0.5)',
        'modal':      '0 24px 70px -10px rgba(0,0,0,0.65)',
        'glow':       '0 0 0 1px rgba(61,184,255,0.35), 0 8px 30px -8px rgba(61,184,255,0.35)',
      },
      animation: {
        'fade-in':  'fadeIn 0.2s ease-out both',
        'slide-up': 'slideUp 0.35s cubic-bezier(0.16,1,0.3,1) both',
        'rise':     'rise 0.5s cubic-bezier(0.16,1,0.3,1) both',
        'pop':      'pop 0.4s cubic-bezier(0.34,1.56,0.64,1) both',
      },
      keyframes: {
        fadeIn:  { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideUp: { '0%': { opacity: '0', transform: 'translateY(8px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        rise:    { '0%': { opacity: '0', transform: 'translateY(16px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        pop:     { '0%': { opacity: '0', transform: 'scale(0.9)' }, '100%': { opacity: '1', transform: 'scale(1)' } },
      },
    },
  },
  plugins: [],
};
