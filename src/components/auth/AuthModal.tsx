import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { Loader2, ShieldCheck, X } from 'lucide-react';
import { auth, googleProvider } from '../../lib/firebase';
import { upsertUserProfile } from '../../services/firestoreService';
import type { UserProfile } from '../../types/esports';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated: (profile: UserProfile) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onAuthenticated,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const resetAndClose = () => {
    if (loading) return;
    setError('');
    onClose();
  };

  const handleGoogleAuth = async () => {
    setError('');
    setLoading(true);
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const profile = await upsertUserProfile(credential.user);
      onAuthenticated(profile);
      setError('');
      onClose();
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Sign-in popup was closed before completing.');
      } else if (code === 'auth/popup-blocked') {
        setError('Browser blocked the sign-in popup. Please allow popups and try again.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={resetAndClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[#0e1522] border border-white/[0.1] p-6 sm:p-7 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-white/15 mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="auth-modal-title"
              className="font-display text-3xl font-bold text-slate-100 leading-tight"
            >
              Sign in to FragGrid
            </h2>
            <p className="mt-1.5 text-sm text-slate-400">
              Sync linked game UIDs, lock squad slots, and access verified room passwords.
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="min-w-[40px] min-h-[40px] -mr-2 -mt-1 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/[0.06] transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-6 space-y-4">
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleAuth}
            className="w-full min-h-[48px] rounded-xl bg-slate-100 hover:bg-white disabled:bg-slate-300 text-slate-950 font-semibold text-sm flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:cursor-wait"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.74 12.27c0-.85-.07-1.68-.22-2.48H12v4.69h6.59a5.64 5.64 0 01-2.44 3.7v3.07h3.95c2.31-2.13 3.64-5.26 3.64-8.98z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.3 0 6.07-1.09 8.09-2.96l-3.95-3.07c-1.09.73-2.5 1.17-4.14 1.17-3.19 0-5.89-2.15-6.85-5.04H1.07v3.16A12 12 0 0012 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.15 14.1a7.2 7.2 0 010-4.2V6.74H1.07a12 12 0 000 10.52l4.08-3.16z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.06 1.14 15.3 0 12 0A12 12 0 001.07 6.74l4.08 3.16C6.11 6.9 8.81 4.75 12 4.75z"
                  />
                </svg>
                <span>Continue with Google</span>
              </>
            )}
          </button>

          {error && (
            <p
              role="alert"
              className="text-xs text-rose-400 bg-rose-500/10 border border-rose-400/30 rounded-lg px-3.5 py-2.5"
            >
              {error}
            </p>
          )}

          <div className="flex items-start gap-2.5 rounded-xl bg-[#070b12] border border-white/[0.06] px-3.5 py-3 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Protected by Google Sign-In. Your game UIDs, squads, and registrations are saved securely to your account.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
