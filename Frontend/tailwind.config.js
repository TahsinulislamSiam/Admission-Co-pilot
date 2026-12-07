import path from 'node:path'
import { fileURLToPath } from 'node:url'

const frontendDir = path.dirname(fileURLToPath(import.meta.url))

/** @type {import('tailwindcss').Config} */
export default {
  content: [path.join(frontendDir, 'index.html'), path.join(frontendDir, 'src/**/*.{js,jsx}')],
  theme: {
    extend: {
      // Shared role-based palette used by every page and component.
      colors: {
        primarySky: '#80CAFD',
        lightSky: '#A6D9FD',
        cloudWhite: '#E4F1FD',
        forestGreen: '#6B9152',
        freshGrass: '#A6CB79',
        meadowLime: '#D0D65E',
        charcoal: '#232826',
        pureWhite: '#FFFFFF',
        white: '#FFFFFF',
        slate: {
          50: '#E4F1FD',
          100: '#D8EAF8',
          200: '#C4DDED',
          300: '#A6D9FD',
          400: '#91B9CC',
          500: '#687D85',
          600: '#526168',
          700: '#3E4A4B',
          800: '#303A38',
          900: '#232826',
          950: '#171B1A',
        },
        brand: {
          50: '#E4F1FD',
          100: '#A6D9FD',
          200: '#80CAFD',
          300: '#80CAFD',
          400: '#A6CB79',
          500: '#6B9152',
          600: '#5A7B45',
          700: '#49663A',
          800: '#34492B',
          900: '#232826',
          950: '#171B1A',
        },
        accent: {
          50: '#F2FAFE',
          100: '#EAF6FD',
          200: '#D9ECF8',
          300: '#C8E8FE',
          400: '#9BCBE6',
          500: '#287EAF',
          600: '#1D638C',
          700: '#174B6A',
          800: '#12384F',
          900: '#111111',
          950: '#080B0D',
        },
        // Semantic colors use shades of the same three-color theme.
        emerald: {
          50: '#F8FAEA',
          100: '#E9EDB5',
          200: '#D0D65E',
          300: '#A6CB79',
          400: '#86A961',
          500: '#6B9152',
          600: '#5A7B45',
          700: '#49663A',
          800: '#34492B',
          900: '#232826',
        },
        amber: {
          50: '#E4F1FD',
          100: '#A6D9FD',
          200: '#80CAFD',
          300: '#62B8EF',
          400: '#469FD7',
          500: '#337FAF',
          600: '#2C678E',
          700: '#2B516B',
          800: '#293F50',
          900: '#232826',
        },
        rose: {
          50: '#F5FAFD',
          100: '#EAF5FB',
          200: '#D7EAF4',
          300: '#B8DDF4',
          400: '#93B9CE',
          500: '#667F88',
          600: '#4D5D5D',
          700: '#394441',
          800: '#2E3832',
          900: '#232826',
        },
        sky: {
          50: '#F2FAFE',
          100: '#C8E8FE',
          200: '#B5E0FE',
          300: '#93CEF7',
          400: '#66B4E8',
          500: '#3A94D0',
          600: '#287EAF',
          700: '#1D638C',
          800: '#174B6A',
          900: '#12384F',
        },
        purple: {
          50: '#E4F1FD',
          100: '#A6D9FD',
          200: '#80CAFD',
          300: '#62B8EF',
          400: '#469FD7',
          500: '#337FAF',
          600: '#2C678E',
          700: '#2B516B',
          800: '#293F50',
          900: '#232826',
        },
        success: '#4A6B35',
        warning: '#9A7F47',
        danger: '#A04A37',
        info: '#287EAF',
      },
      fontFamily: {
        // Latin-first stack: Inter renders English, Hind Siliguri covers Bangla glyphs
        sans: [
          'Inter',
          'Hind Siliguri',
          'Noto Sans Bengali',
          'ui-sans-serif',
          'system-ui',
          'sans-serif',
        ],
        // Bangla-first stack used when UI language is Bangla
        // Book-style serif for English headlines; Bangla glyphs fall through to Hind Siliguri
        display: ['Newsreader', 'Hind Siliguri', 'Noto Sans Bengali', 'Georgia', 'serif'],
        bangla: ['Hind Siliguri', 'Noto Sans Bengali', 'Inter', 'sans-serif'],
      },
      spacing: {
        18: '4.5rem',
        22: '5.5rem',
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(17 17 17 / 0.05)',
        'card-hover': '0 12px 32px -12px rgb(18 56 79 / 0.2)',
      },
      keyframes: {
        'typing-dot': {
          '0%, 60%, 100%': { transform: 'translateY(0px)', opacity: '0.4' },
          '30%': { transform: 'translateY(-4px)', opacity: '1' },
        },
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(4px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-up': {
          from: { opacity: '0', transform: 'translateY(12px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in-up': {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'pop-in': {
          '0%': { opacity: '0', transform: 'scale(0.92)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        // Seamless horizontal loop: the track holds two identical copies of the
        // content, so shifting by exactly half its width looks endless.
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        marquee: {
          from: { transform: 'translateX(0)' },
          to: { transform: 'translateX(-50%)' },
        },
      },
      animation: {
        'typing-dot': 'typing-dot 1.2s ease-in-out infinite',
        'fade-in': 'fade-in 0.3s ease-out',
        'slide-up': 'slide-up 0.4s ease-out',
        'fade-in-up': 'fade-in-up 0.6s cubic-bezier(0.22, 1, 0.36, 1) both',
        'pop-in': 'pop-in 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
        float: 'float 6s ease-in-out infinite',
        marquee: 'marquee 45s linear infinite',
      },
    },
  },
  plugins: [],
}
