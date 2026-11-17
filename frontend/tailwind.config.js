/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#1E5AE6', // Figma Royal Blue
          700: '#1d4ed8',
          800: '#1e40af',
          900: '#1e3a8a',
          950: '#172554',
        },
        // Garis/border lebih lembut dan sedikit kebiruan.
        slate: {
          200: '#e3e9f2',
        },
        navy: {
          800: '#1e293b',
          900: '#0f172a',
          950: '#090d16',
        }
      },
      // Poppins 800/900 terasa terlalu tebal dan kaku; ratakan ke 700 agar judul tetap tegas tapi lebih lembut.
      // Huruf kecil dinaikkan agar mudah dibaca (referensi KSTI): xs 13px, sm 15px.
      fontSize: {
        xs: ['0.8125rem', { lineHeight: '1.25rem' }],
        sm: ['0.9375rem', { lineHeight: '1.5rem' }],
        base: ['1rem', { lineHeight: '1.65rem' }],
      },
      // Sudut lebih membulat agar tampilan tidak kaku.
      borderRadius: {
        xl: '1rem',
        '2xl': '1.5rem',
        '3xl': '2rem',
      },
      fontWeight: {
        extrabold: '700',
        black: '700',
      },
      fontFamily: {
        // Poppins: lebih membulat dan ramah dibanding Google Sans Flex.
        sans: ['Poppins', 'Google Sans Flex', 'system-ui', 'sans-serif'],
      }
    },
  },
  plugins: [],
}

