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
        // 400/500 dipakai untuk teks sekunder di ~300 tempat. Nilai bawaan Tailwind gagal WCAG AA
        // (slate-400 2,56:1 di putih; slate-500 4,27:1 di panel #eef3fb), jadi digelapkan dengan rona yang sama:
        // 400 = 4,66:1 dan 500 >= 5,3:1 di panel biru muda, lebih tinggi lagi di putih.
        slate: {
          200: '#e3e9f2',
          400: '#5f6e83',
          500: '#526177',
        },
        gray: {
          400: '#6b7280',
          500: '#555d6b',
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

