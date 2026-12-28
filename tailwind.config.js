/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      // Read the brand-font variables set by src/lib/font.ts so the utilities
      // follow the fonts uploaded in the admin instead of hard-coded stacks.
      fontFamily: {
        sans: ['var(--font-body)', '"Inter"', 'system-ui', 'sans-serif'],
        display: ['var(--font-heading)', '"Plus Jakarta Sans"', '"Inter"', 'system-ui', 'sans-serif'],
      },
      colors: {
        // Primary and accent read CSS variables (RGB triplets) so the colour
        // scheme saved under Site settings restyles the whole site at runtime.
        // The built-in values live in src/index.css; see src/lib/colors.ts.
        primary: {
          50: 'rgb(var(--color-primary-50) / <alpha-value>)',
          100: 'rgb(var(--color-primary-100) / <alpha-value>)',
          200: 'rgb(var(--color-primary-200) / <alpha-value>)',
          300: 'rgb(var(--color-primary-300) / <alpha-value>)',
          400: 'rgb(var(--color-primary-400) / <alpha-value>)',
          500: 'rgb(var(--color-primary-500) / <alpha-value>)',
          600: 'rgb(var(--color-primary-600) / <alpha-value>)',
          700: 'rgb(var(--color-primary-700) / <alpha-value>)',
          800: 'rgb(var(--color-primary-800) / <alpha-value>)',
          900: 'rgb(var(--color-primary-900) / <alpha-value>)',
          950: 'rgb(var(--color-primary-950) / <alpha-value>)',
        },
        accent: {
          50: 'rgb(var(--color-accent-50) / <alpha-value>)',
          100: 'rgb(var(--color-accent-100) / <alpha-value>)',
          200: 'rgb(var(--color-accent-200) / <alpha-value>)',
          300: 'rgb(var(--color-accent-300) / <alpha-value>)',
          400: 'rgb(var(--color-accent-400) / <alpha-value>)',
          500: 'rgb(var(--color-accent-500) / <alpha-value>)',
          600: 'rgb(var(--color-accent-600) / <alpha-value>)',
          700: 'rgb(var(--color-accent-700) / <alpha-value>)',
          800: 'rgb(var(--color-accent-800) / <alpha-value>)',
          900: 'rgb(var(--color-accent-900) / <alpha-value>)',
        },
        success: {
          50: '#edfaf3',
          100: '#d3f2e2',
          200: '#a9e5c8',
          300: '#71d1a7',
          400: '#40b786',
          500: '#249b6c',
          600: '#197d57',
          700: '#156447',
          800: '#124f39',
          900: '#0e3526',
        },
        warning: {
          50: '#fdf5e7',
          100: '#f9e7c3',
          200: '#f2cd85',
          300: '#eaad47',
          400: '#e39a26',
          500: '#c67d13',
          600: '#a36110',
          700: '#824a10',
          800: '#61370f',
          900: '#422509',
        },
        danger: {
          50: '#fdeeee',
          100: '#fbdada',
          200: '#f6b6b6',
          300: '#ee8b8b',
          400: '#e15f5f',
          500: '#cd3f3f',
          600: '#af2f2f',
          700: '#8f2525',
          800: '#6d1d1d',
          900: '#4a1515',
        },
        ink: {
          50: '#f6f8f9',
          100: '#eceff1',
          200: '#d9dee2',
          300: '#b8c2ca',
          400: '#8d9ba6',
          500: '#6b7a87',
          600: '#52606c',
          700: '#3f4b56',
          800: '#2d3841',
          900: '#1b242c',
          950: '#101820',
        },
        sand: {
          50: '#faf9f6',
          100: '#f3f1ea',
          200: '#e7e3d6',
        },
      },
      boxShadow: {
        card: '0 1px 3px rgba(16, 24, 32, 0.06), 0 8px 24px -12px rgba(16, 24, 32, 0.12)',
        'card-hover':
          '0 2px 6px rgba(16, 24, 32, 0.08), 0 16px 36px -14px rgba(16, 24, 32, 0.2)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'slide-in': {
          from: { transform: 'translateX(24px)', opacity: '0' },
          to: { transform: 'translateX(0)', opacity: '1' },
        },
        'fade-up': {
          from: { transform: 'translateY(10px)', opacity: '0' },
          to: { transform: 'translateY(0)', opacity: '1' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.2s ease-out',
        'slide-in': 'slide-in 0.25s ease-out',
        'fade-up': 'fade-up 0.35s ease-out',
      },
    },
  },
  plugins: [],
};
