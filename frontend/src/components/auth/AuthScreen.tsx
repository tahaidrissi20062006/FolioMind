import React, { useState } from 'react';
import { Globe, Loader2, Lock, Mail, Sparkles, User as UserIcon } from 'lucide-react';
import type { LangCode } from '../../types';
import { TRANSLATIONS } from '../../i18n/translations';
import { useAuth } from '../../context/AuthContext';

interface AuthScreenProps {
  lang: LangCode;
  setLang: (code: LangCode) => void;
}

export function AuthScreen({ lang, setLang }: AuthScreenProps) {
  const t = TRANSLATIONS[lang];
  const { login, register } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
      className="relative min-h-screen bg-[#06070C] text-slate-100 flex flex-col items-center justify-center p-4 bg-dot-grid overflow-hidden"
    >
      {/* Ambient Aurora */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 -start-32 w-96 h-96 rounded-full bg-violet-600/20 blur-[120px]" />
        <div className="absolute bottom-0 end-1/4 w-[28rem] h-[28rem] rounded-full bg-cyan-500/15 blur-[140px]" />
      </div>

      {/* Top Language Switcher */}
      <div className="relative z-10 mb-6 flex items-center gap-2 bg-[#0B0D15]/90 p-1.5 rounded-2xl border border-white/[0.08] shadow-xl">
        <div className="px-2 text-cyan-400">
          <Globe className="w-4 h-4" />
        </div>
        {(['en', 'fr', 'ar'] as LangCode[]).map((code) => (
          <button
            key={code}
            type="button"
            onClick={() => setLang(code)}
            className={`px-3 py-1 rounded-xl text-xs font-semibold uppercase transition-all cursor-pointer ${
              lang === code
                ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-600/30'
                : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
            }`}
          >
            {code === 'ar' ? 'عربي' : code}
          </button>
        ))}
      </div>

      {/* Auth Card */}
      <div className="relative z-10 w-full max-w-md rounded-3xl bg-[#0B0D15]/90 backdrop-blur-2xl border border-white/[0.09] p-8 shadow-2xl">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="relative w-12 h-12 rounded-2xl bg-gradient-to-tr from-violet-600 via-fuchsia-500 to-cyan-400 p-[1px] shadow-lg shadow-violet-500/25 mb-3">
            <div className="w-full h-full rounded-2xl bg-[#0D101B] flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-cyan-300" />
            </div>
          </div>
          <div className="flex items-center gap-1.5 mb-1">
            <h1 className="font-extrabold text-xl tracking-tight text-white">FolioMind</h1>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-violet-500/15 text-violet-300 border border-violet-500/25">
              AI
            </span>
          </div>
          <h2 className="text-lg font-bold text-white mt-2">
            {mode === 'login' ? t.auth.loginTitle : t.auth.registerTitle}
          </h2>
          <p className="text-xs text-slate-400 mt-1 max-w-xs leading-relaxed">
            {mode === 'login' ? t.auth.loginSubtitle : t.auth.registerSubtitle}
          </p>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200 text-center">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {t.auth.fullNameLabel}
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-500 absolute start-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t.auth.fullNamePlaceholder}
                  className="w-full ps-10 pe-3.5 py-2.5 rounded-xl bg-black/40 border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500/70"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {t.auth.emailLabel}
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute start-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                dir="ltr"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.auth.emailPlaceholder}
                className="w-full ps-10 pe-3.5 py-2.5 rounded-xl bg-black/40 border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500/70"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {t.auth.passwordLabel}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute start-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                dir="ltr"
                required
                minLength={mode === 'register' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.auth.passwordPlaceholder}
                className="w-full ps-10 pe-3.5 py-2.5 rounded-xl bg-black/40 border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500/70"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-600 hover:from-violet-500 hover:via-indigo-500 hover:to-cyan-500 disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-violet-600/25 transition-all cursor-pointer"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{mode === 'login' ? t.auth.loginSubmit : t.auth.registerSubmit}</span>
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-white/[0.07] text-center">
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setMode((m) => (m === 'login' ? 'register' : 'login'));
            }}
            className="text-xs font-medium text-cyan-300 hover:text-white transition cursor-pointer"
          >
            {mode === 'login' ? t.auth.switchToRegister : t.auth.switchToLogin}
          </button>
        </div>
      </div>
    </div>
  );
}