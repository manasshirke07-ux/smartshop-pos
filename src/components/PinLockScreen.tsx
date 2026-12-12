import React, { useCallback, useState } from 'react';
import { Delete, Lock, ShieldCheck, Store, User } from 'lucide-react';

interface PinLockScreenProps {
  expectedUsername?: string;
  expectedPin?: string;
  onUnlock: () => void;
}

const KEYPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
];

export const PinLockScreen: React.FC<PinLockScreenProps> = ({
  expectedUsername = '9595122726',
  expectedPin = '2004',
  onUnlock,
}) => {
  const [username, setUsername] = useState<string>('');
  const [pin, setPin] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isShaking, setIsShaking] = useState<boolean>(false);

  const verifyCredentials = useCallback(
    (candidateUser: string, candidatePin: string) => {
      const cleanUser = candidateUser.trim();
      if (cleanUser === expectedUsername && candidatePin === expectedPin) {
        setErrorMsg('');
        onUnlock();
      } else {
        setErrorMsg('Invalid Username or 4-digit Passcode.');
        setIsShaking(true);
        setTimeout(() => {
          setIsShaking(false);
          setPin('');
        }, 480);
      }
    },
    [expectedPin, expectedUsername, onUnlock]
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (isShaking) return;
      setErrorMsg('');
      setPin((prev) => {
        if (prev.length >= 4) return prev;
        return prev + digit;
      });
    },
    [isShaking]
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) {
      setErrorMsg('Please enter your Username.');
      return;
    }
    if (pin.length !== 4) {
      setErrorMsg('Please enter your 4-digit Passcode.');
      return;
    }
    verifyCredentials(username, pin);
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className={`w-full max-w-sm bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/20 p-6 sm:p-8 flex flex-col items-center ${
          isShaking ? 'animate-shake' : ''
        }`}
      >
        <div className="w-14 h-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/30 mb-4">
          <Store className="w-7 h-7" />
        </div>

        <h1 className="text-xl font-bold text-slate-900 tracking-tight">Tejas Collection</h1>
        <p className="text-sm text-slate-500 mt-1 flex items-center gap-1.5 mb-5">
          <Lock className="w-3.5 h-3.5 text-indigo-600" />
          Shop POS Login
        </p>

        {/* Username Field */}
        <div className="w-full space-y-3 mb-4">
          <div>
            <label
              htmlFor="pos-login-username"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Username
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="pos-login-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setErrorMsg('');
                }}
                placeholder="Enter username"
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-white border border-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none text-sm font-bold text-slate-900"
              />
            </div>
          </div>

          {/* Passcode Field */}
          <div>
            <label
              htmlFor="pos-login-passcode"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Passcode (4 digits)
            </label>
            <input
              id="pos-login-passcode"
              type="password"
              inputMode="numeric"
              maxLength={4}
              autoComplete="current-password"
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                setErrorMsg('');
              }}
              placeholder="••••"
              className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none text-center text-lg font-extrabold tracking-[0.5em] text-slate-900"
            />
          </div>
        </div>

        {/* PIN Indicator Dots */}
        <div className="flex items-center justify-center gap-4 mb-3" aria-label="PIN entry dots">
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pin.length;
            return (
              <div
                key={idx}
                className={`w-3.5 h-3.5 rounded-full transition-all duration-150 ${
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
        <div className="min-h-[20px] mb-3 text-center">
          {errorMsg && <p className="text-xs font-semibold text-rose-600 animate-pop">{errorMsg}</p>}
        </div>

        {/* Numeric Keypad for Passcode */}
        <div className="grid grid-cols-3 gap-2.5 w-full max-w-[260px] mb-4">
          {KEYPAD_ROWS.flat().map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              className="h-12 rounded-2xl bg-slate-100 hover:bg-indigo-50 active:bg-indigo-600 active:text-white text-slate-900 font-bold text-xl transition-all duration-100 shadow-sm border border-slate-200/80 select-none"
            >
              {digit}
            </button>
          ))}

          <button
            type="button"
            onClick={handleClear}
            className="h-12 rounded-2xl bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-600 font-semibold text-xs transition-all select-none border border-slate-200/80"
          >
            Clear
          </button>

          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-12 rounded-2xl bg-slate-100 hover:bg-indigo-50 active:bg-indigo-600 active:text-white text-slate-900 font-bold text-xl transition-all duration-100 shadow-sm border border-slate-200/80 select-none"
          >
            0
          </button>

          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Backspace"
            className="h-12 rounded-2xl bg-slate-100 hover:bg-rose-50 active:bg-rose-500 active:text-white text-slate-700 flex items-center justify-center transition-all select-none border border-slate-200/80"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>

        <button
          type="submit"
          className="w-full py-3.5 px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-lg shadow-indigo-600/25 transition-all"
        >
          Login &amp; Unlock POS
        </button>

        <div className="mt-5 flex items-center gap-1.5 text-[11px] text-slate-400">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
          <span>Protected Counter Session</span>
        </div>
      </form>
    </div>
  );
};
