import React, { useRef } from 'react';

interface PinInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  disabled?: boolean;
  /** Dipanggil saat semua kotak terisi (mis. untuk fokus ke tombol). */
  onComplete?: (value: string) => void;
  id?: string;
}

/**
 * Input PIN per digit (satu kotak per angka). Ketik untuk maju otomatis, Backspace untuk mundur,
 * panah kiri/kanan untuk pindah, dan tempel (paste) PIN utuh untuk mengisi semua kotak sekaligus.
 */
export const PinInput: React.FC<PinInputProps> = ({ value, onChange, length = 5, disabled, onComplete, id }) => {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? '');

  const focus = (index: number) => refs.current[Math.max(0, Math.min(length - 1, index))]?.focus();

  const commit = (next: string) => {
    const clean = next.replace(/\D/g, '').slice(0, length);
    onChange(clean);
    if (clean.length === length) onComplete?.(clean);
  };

  const setDigit = (index: number, digit: string) => {
    const chars = digits.slice();
    chars[index] = digit;
    // Kotak kosong di tengah tidak boleh membuat PIN bergeser: potong pada kotak kosong pertama.
    const firstEmpty = chars.findIndex((c) => !c);
    commit((firstEmpty === -1 ? chars : chars.slice(0, firstEmpty)).join(''));
  };

  const handleChange = (index: number, raw: string) => {
    const typed = raw.replace(/\D/g, '');
    if (!typed) return;
    if (typed.length > 1) {
      // Autofill atau ketik cepat: isi mulai dari kotak ini.
      commit(value.slice(0, index) + typed);
      focus(index + typed.length);
      return;
    }
    setDigit(index, typed);
    focus(index + 1);
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      if (digits[index]) {
        commit(value.slice(0, index));
      } else if (index > 0) {
        commit(value.slice(0, index - 1));
        focus(index - 1);
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      focus(index - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      focus(index + 1);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '');
    if (!pasted) return;
    e.preventDefault();
    commit(pasted);
    focus(pasted.length);
  };

  return (
    <div className="flex gap-2 sm:gap-3" role="group" aria-label={`PIN ${length} digit`}>
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            refs.current[index] = el;
          }}
          id={index === 0 ? id : undefined}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          maxLength={length}
          aria-label={`Digit PIN ${index + 1} dari ${length}`}
          value={digit}
          disabled={disabled}
          onChange={(e) => handleChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={handlePaste}
          onFocus={(e) => e.target.select()}
          className="aspect-square h-auto w-full min-w-0 max-w-[64px] rounded-2xl border border-slate-300 bg-white text-center text-xl font-semibold text-[#0b2447] transition focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:opacity-60"
        />
      ))}
    </div>
  );
};
