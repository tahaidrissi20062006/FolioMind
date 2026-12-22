import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Lock,
  Mail,
  User as UserIcon,
} from 'lucide-react';
import type { LangCode } from '../../types';
import { TRANSLATIONS } from '../../i18n/translations';
import { useAuth } from '../../context/AuthContext';

interface AuthScreenProps {
  lang: LangCode;
  setLang: (code: LangCode) => void;
}

const LANG_OPTIONS: { code: LangCode; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'fr', label: 'FR' },
  { code: 'ar', label: 'عربي' },
];

function FolioMindLogo({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="fmAuthLogoGrad" x1="12" y1="20" x2="52" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ECEEF2" />
          <stop offset="55%" stopColor="#94A3FF" />
          <stop offset="100%" stopColor="#7DD3FC" />
        </linearGradient>
      </defs>
      <path
        d="M32 10L34.3 15.7L40 18L34.3 20.3L32 26L29.7 20.3L24 18L29.7 15.7L32 10Z"
        fill="#ECEEF2"
      />
      <path
        d="M14 29.5C14 27.6 15.6 26 17.5 26H26C29.3 26 32 28.7 32 32V49.5C32 47.3 29.9 45.5 27.3 45.5H17C15.3 45.5 14 44.2 14 42.5V29.5Z"
        stroke="url(#fmAuthLogoGrad)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M50 29.5C50 27.6 48.4 26 46.5 26H38C34.7 26 32 28.7 32 32V49.5C32 47.3 34.1 45.5 36.7 45.5H47C48.7 45.5 50 44.2 50 42.5V29.5Z"
        stroke="url(#fmAuthLogoGrad)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M19.5 34.5H26.5M19.5 39.5H25" stroke="#94A3FF" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" />
      <path d="M37.5 34.5H44.5M39 39.5H44.5" stroke="#7DD3FC" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function AuthScreen({ lang, setLang }: AuthScreenProps) {
  const t = TRANSLATIONS[lang];
  const { login, register } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(fullName, email, password);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Authentication failed';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      dir={t.dir}
      className="relative min-h-screen bg-[#0B0C0F] text-[#ECEEF2] flex flex-col items-center justify-center p-4 sm:p-6 overflow-hidden selection:bg-indigo-500/30 selection:text-indigo-100"
    >
      {/* Animated Obsidian Aurora Backdrop matching App.tsx */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="fm-aurora-1 absolute -top-40 -start-32 w-[38rem] h-[38rem] rounded-full bg-indigo-500/[0.08] blur-[140px]" />
        <div className="fm-aurora-2 absolute top-1/4 end-[-8rem] w-[34rem] h-[34rem] rounded-full bg-sky-500/[0.065] blur-[150px]" />
        <div className="fm-aurora-3 absolute -bottom-44 start-1/3 w-[36rem] h-[36rem] rounded-full bg-violet-500/[0.055] blur-[150px]" />
        <div className="bg-dot-grid absolute inset-0 opacity-60" />
        <div className="fm-noise-overlay absolute inset-0" />
      </div>

      {/* Compact Top Language Switcher */}
      <div className="relative z-10 mb-6 flex items-center gap-0.5 bg-[#171A21]/90 p-1 rounded-full border border-white/[0.07] shadow-lg backdrop-blur-xl">
        <Globe className="w-3.5 h-3.5 text-[#7E8594] mx-2" />
        {LANG_OPTIONS.map((item) => (
          <button
            key={item.code}
            type="button"
            onClick={() => setLang(item.code)}
            className={`px-3 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer ${
              lang === item.code
                ? 'bg-white/[0.12] text-[#ECEEF2]'
                : 'text-[#7E8594] hover:text-[#ECEEF2]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Floating Glass Auth Card */}
      <div className="animate-message relative z-10 w-full max-w-[420px] fm-island rounded-[28px] p-7 sm:p-9">
        <div className="flex flex-col items-center text-center mb-7">
          <div className="w-14 h-14 rounded-2xl bg-[#1A1D24] border border-white/[0.08] flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] mb-4">
            <FolioMindLogo className="w-8 h-8" />
          </div>

          <div className="flex items-center gap-2 mb-3">
            <span className="text-[17px] font-semibold tracking-tight text-[#ECEEF2]">
              FolioMind
            </span>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-indigo-500/12 text-[#9AA8FF] border border-indigo-400/20">
              {t.subtitle}
            </span>
          </div>

          <h1 className="text-xl font-semibold tracking-tight text-[#ECEEF2]">
            {mode === 'login' ? t.auth.loginTitle : t.auth.registerTitle}
          </h1>
          <p className="text-[12.5px] text-[#969CA8] mt-1.5 max-w-xs leading-relaxed">
            {mode === 'login' ? t.auth.loginSubtitle : t.auth.registerSubtitle}
          </p>
        </div>

        {/* Mode Switch Pill */}
        <div className="grid grid-cols-2 gap-1 p-1 mb-5 rounded-full bg-[#0E1015]/80 border border-white/[0.06]">
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setMode('login');
            }}
            className={`py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
              mode === 'login'
                ? 'bg-[#1C2028] text-[#ECEEF2] border border-white/[0.08]'
                : 'text-[#7E8594] hover:text-[#ECEEF2]'
            }`}
          >
            {t.auth.loginSubmit}
          </button>
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setMode('register');
            }}
            className={`py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
              mode === 'register'
                ? 'bg-[#1C2028] text-[#ECEEF2] border border-white/[0.08]'
                : 'text-[#7E8594] hover:text-[#ECEEF2]'
            }`}
          >
            {t.auth.registerSubmit}
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-400/25 text-xs text-rose-200 text-center leading-relaxed">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-[11.5px] font-medium text-[#B8BEC9] mb-1.5">
                {t.auth.fullNameLabel}
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-[#666D7A] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t.auth.fullNamePlaceholder}
                  className="w-full ps-10 pe-3.5 py-2.5 rounded-xl bg-[#0E1015]/85 border border-white/[0.08] text-sm text-[#ECEEF2] placeholder-[#666D7A] focus:outline-none focus:border-[#8C9BFF]/60 focus:bg-[#0E1015] transition"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11.5px] font-medium text-[#B8BEC9] mb-1.5">
              {t.auth.emailLabel}
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#666D7A] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                dir="ltr"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.auth.emailPlaceholder}
                className="w-full ps-10 pe-3.5 py-2.5 rounded-xl bg-[#0E1015]/85 border border-white/[0.08] text-sm text-[#ECEEF2] placeholder-[#666D7A] focus:outline-none focus:border-[#8C9BFF]/60 focus:bg-[#0E1015] transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11.5px] font-medium text-[#B8BEC9] mb-1.5">
              {t.auth.passwordLabel}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#666D7A] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                required
                minLength={mode === 'register' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.auth.passwordPlaceholder}
                className="w-full ps-10 pe-10 py-2.5 rounded-xl bg-[#0E1015]/85 border border-white/[0.08] text-sm text-[#ECEEF2] placeholder-[#666D7A] focus:outline-none focus:border-[#8C9BFF]/60 focus:bg-[#0E1015] transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute end-3 top-1/2 -translate-y-1/2 text-[#666D7A] hover:text-[#ECEEF2] transition cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full mt-1 py-2.5 rounded-full bg-[#ECEEF2] hover:bg-white disabled:opacity-50 text-[#0B0C0F] font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{mode === 'login' ? t.auth.loginSubmit : t.auth.registerSubmit}</span>
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-white/[0.06] text-center">
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setMode((m) => (m === 'login' ? 'register' : 'login'));
            }}
            className="text-xs font-medium text-[#9AA8FF] hover:text-[#ECEEF2] transition cursor-pointer"
          >
            {mode === 'login' ? t.auth.switchToRegister : t.auth.switchToLogin}
          </button>
        </div>
      </div>

      <p className="relative z-10 mt-6 text-[11px] text-[#666D7A] tracking-wide">
        {t.badge}
      </p>
    </div>
  );
}
