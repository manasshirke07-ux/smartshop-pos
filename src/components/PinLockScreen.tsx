import React, { useCallback, useEffect, useState } from 'react';
import { Delete, Lock, ShieldCheck, Store } from 'lucide-react';

interface PinLockScreenProps {
  expectedPin?: string;
  onUnlock: () => void;
}

const KEYPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
];

export const PinLockScreen: React.FC<PinLockScreenProps> = ({
  expectedPin = '2004',
  onUnlock,
}) => {
  const [pin, setPin] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isShaking, setIsShaking] = useState<boolean>(false);

  const verifyPin = useCallback(
    (candidate: string) => {
      if (candidate === expectedPin) {
        setErrorMsg('');
        onUnlock();
      } else {
        setErrorMsg('Incorrect PIN. Please enter 4-digit shop passcode.');
        setIsShaking(true);
        setTimeout(() => {
          setIsShaking(false);
          setPin('');
        }, 480);
      }
    },
    [expectedPin, onUnlock]
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (isShaking) return;
      setErrorMsg('');
      setPin((prev) => {
        if (prev.length >= 4) return prev;
        const next = prev + digit;
        if (next.length === 4) {
          // Slight delay lets the 4th dot light up before verifying
          setTimeout(() => verifyPin(next), 90);
        }
        return next;
      });
    },
    [isShaking, verifyPin]
  );

  const handleBackspace = useCallback(() => {
    if (isShaking) return;
    setErrorMsg('');
    setPin((prev) => prev.slice(0, -1));
  }, [isShaking]);

  const handleClear = useCallback(() => {
    if (isShaking) return;
    setErrorMsg('');
    setPin('');
  }, [isShaking]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape' || e.key === 'Delete') {
        e.preventDefault();
        handleClear();
      } else if (e.key === 'Enter' && pin.length === 4) {
        e.preventDefault();
        verifyPin(pin);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBackspace, handleClear, handleDigit, pin, verifyPin]);

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/20 p-6 sm:p-8 flex flex-col items-center">
        <div className="w-14 h-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/30 mb-4">
          <Store className="w-7 h-7" />
        </div>

        <h1 className="text-xl font-bold text-slate-900 tracking-tight">Tejas Collection</h1>
        <p className="text-sm text-slate-500 mt-1 flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-indigo-600" />
          Enter 4-digit shop passcode
        </p>

        {/* PIN Indicator Dots */}
        <div
          className={`flex items-center justify-center gap-4 my-6 ${
            isShaking ? 'animate-shake' : ''
          }`}
          aria-label="PIN entry dots"
        >
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pin.length;
            return (
              <div
                key={idx}
                className={`w-4 h-4 rounded-full transition-all duration-150 ${
                  errorMsg
                    ? 'bg-rose-500 ring-4 ring-rose-100 scale-110'
                    : filled
                    ? 'bg-indigo-600 ring-4 ring-indigo-100 scale-110'
                    : 'bg-slate-200 border border-slate-300'
                }`}
              />
            );
          })}
        </div>

        {/* Error Message */}
        <div className="min-h-[24px] mb-3 text-center">
          {errorMsg ? (
            <p className="text-xs font-semibold text-rose-600 animate-pop">{errorMsg}</p>
          ) : (
            <p className="text-xs text-slate-400">Tap numbers or use keyboard</p>
          )}
        </div>

        {/* Numeric Keypad */}
        <div className="grid grid-cols-3 gap-3 w-full max-w-[280px]">
          {KEYPAD_ROWS.flat().map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              className="h-14 sm:h-16 rounded-2xl bg-slate-100 hover:bg-indigo-50 active:bg-indigo-600 active:text-white text-slate-900 font-bold text-2xl transition-all duration-100 shadow-sm border border-slate-200/80 select-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {digit}
            </button>
          ))}

          <button
            type="button"
            onClick={handleClear}
            className="h-14 sm:h-16 rounded-2xl bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-600 font-semibold text-sm transition-all select-none border border-slate-200/80"
          >
            Clear
          </button>

          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-14 sm:h-16 rounded-2xl bg-slate-100 hover:bg-indigo-50 active:bg-indigo-600 active:text-white text-slate-900 font-bold text-2xl transition-all duration-100 shadow-sm border border-slate-200/80 select-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            0
          </button>

          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Backspace"
            className="h-14 sm:h-16 rounded-2xl bg-slate-100 hover:bg-rose-50 active:bg-rose-500 active:text-white text-slate-700 flex items-center justify-center transition-all select-none border border-slate-200/80"
          >
            <Delete className="w-6 h-6" />
          </button>
        </div>

        <div className="mt-6 flex items-center gap-1.5 text-[11px] text-slate-400">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
          <span>Protected Counter Session</span>
        </div>
      </div>
    </div>
  );
};
