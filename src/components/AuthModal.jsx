import React, { useState } from 'react';
import { X, AlertCircle } from 'lucide-react';
import {
  isFirebaseConfigured,
  signInWithGoogle,
  signInWithEmail,
  registerWithEmail,
} from '../services/firebaseService';

export default function AuthModal({ isOpen, onClose }) {
  const [mode, setMode] = useState('signin'); // signin | signup
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!isOpen) return null;

  const configured = isFirebaseConfigured();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'signin') {
        await signInWithEmail(email, password);
      } else {
        await registerWithEmail(email, password);
      }
      onClose();
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setBusy(true);
    try {
      await signInWithGoogle();
      onClose();
    } catch (err) {
      setError(err.message || 'Google sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#1D1D1F]/35 backdrop-blur-md flex items-center justify-center p-4">
      <div className="glass-elevated rounded-3xl p-6 w-full max-w-md space-y-5 shadow-2xl relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-white/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div>
          <h3 className="text-xl font-bold text-[var(--text-primary)]">
            {mode === 'signin' ? 'Sign in to Music' : 'Create an account'}
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Sync liked songs, playlists, favourite artists, and history via Firebase Firestore.
          </p>
        </div>

        {!configured ? (
          <div className="bg-[var(--bg-input)] border border-amber-500/35 rounded-2xl p-4 space-y-2 text-xs text-[var(--text-secondary)]">
            <div className="flex items-center gap-2 text-amber-400 font-semibold">
              <AlertCircle className="w-4 h-4" />
              Firebase Not Configured Yet
            </div>
            <p>
              Add your <code className="text-[var(--text-primary)]">VITE_FIREBASE_*</code>{' '}
              variables to <code className="text-[var(--text-primary)]">.env</code> to enable
              Firebase Auth &amp; Firestore sync. Until then, your preferences and video IDs are
              saved locally in your browser.
            </p>
          </div>
        ) : (
          <>
            {error && (
              <div className="bg-[#FA233B]/15 border border-[#FA233B]/40 text-[#FB5C74] text-xs rounded-xl p-3">
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={handleGoogle}
              className="w-full py-2.5 rounded-full bg-white text-[#0b0b0f] text-sm font-semibold hover:bg-white/90 disabled:opacity-50 cursor-pointer shadow"
            >
              Continue with Google
            </button>

            <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
              <div className="flex-1 h-px bg-[var(--border-subtle)]" />
              <span>or</span>
              <div className="flex-1 h-px bg-[var(--border-subtle)]" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="w-full bg-[var(--bg-input)] text-[var(--text-primary)] placeholder-[var(--text-secondary)] text-sm rounded-xl px-3.5 py-2.5 border border-[var(--border-muted)] focus:outline-none focus:ring-2 focus:ring-[#FA233B]/50"
              />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 chars)"
                className="w-full bg-[var(--bg-input)] text-[var(--text-primary)] placeholder-[var(--text-secondary)] text-sm rounded-xl px-3.5 py-2.5 border border-[var(--border-muted)] focus:outline-none focus:ring-2 focus:ring-[#FA233B]/50"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#FA233B] to-[#FB5C74] text-white text-sm font-semibold hover:opacity-95 disabled:opacity-50 cursor-pointer shadow-lg shadow-[#FA233B]/25"
              >
                {mode === 'signin' ? 'Sign In' : 'Create Account'}
              </button>
            </form>

            <p className="text-xs text-center text-[var(--text-secondary)]">
              {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
              <button
                type="button"
                onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
                className="text-[#FA233B] font-semibold hover:underline cursor-pointer"
              >
                {mode === 'signin' ? 'Sign up' : 'Sign in'}
              </button>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
