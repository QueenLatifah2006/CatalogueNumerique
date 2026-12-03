import React, { useState } from 'react';
import { signInWithPopup, signOut, User } from 'firebase/auth';
import { ArrowLeft, LogOut, ShieldAlert, ShieldCheck } from 'lucide-react';
import { ADMIN_EMAIL, auth, googleProvider } from '../firebase';
import { MaisonKLogo } from './MaisonKLogo';

interface AtelierAuthGateProps {
  currentUser: User | null;
  onBackToStore: () => void;
}

export const AtelierAuthGate: React.FC<AtelierAuthGateProps> = ({
  currentUser,
  onBackToStore,
}) => {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isWrongAccount = Boolean(
    currentUser &&
      (currentUser.email?.toLowerCase() !== ADMIN_EMAIL ||
        !currentUser.emailVerified)
  );

  const handleGoogleSignIn = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Connexion annulée. Cliquez de nouveau pour vous identifier.');
      } else if (code === 'auth/popup-blocked') {
        setError(
          'Votre navigateur a bloqué la fenêtre Google. Autorisez les fenêtres contextuelles et réessayez.'
        );
      } else {
        setError('Impossible de finaliser la connexion Google. Réessayez.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSwitchAccount = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await signOut(auth);
      await signInWithPopup(auth, googleProvider);
    } catch {
      setError('Impossible de changer de compte Google.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto w-full px-4 pt-12 pb-20">
      <div className="bg-white border border-[#eae7eb] rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col gap-5">
        <div className="flex items-center gap-3">
          <MaisonKLogo className="w-10 h-10 shrink-0" />
          <div>
            <h1 className="font-display text-lg font-bold text-[#1b1b1e]">
              Accès Privé Atelier
            </h1>
            <p className="text-xs text-[#57423b]">
              Espace réservé à l’administratrice La Maison de la Broderie
            </p>
          </div>
        </div>

        {isWrongAccount ? (
          <div className="p-3.5 rounded-xl bg-[#ffdad6]/70 border border-[#ba1a1a]/20 text-xs text-[#93000a] flex items-start gap-2.5 leading-relaxed">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex flex-col gap-1">
              <span className="font-bold">Compte non autorisé</span>
              <span>
                Vous êtes connecté avec{' '}
                <strong className="font-mono">{currentUser?.email}</strong>, qui
                n’est pas habilité pour gérer ce catalogue.
              </span>
            </div>
          </div>
        ) : (
          <div className="p-3.5 rounded-xl bg-[#f6f2f7] text-xs text-[#57423b] flex items-start gap-2.5 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#006d2f] shrink-0 mt-0.5" />
            <span>
              Connexion sécurisée en 1 clic par compte Google autorisé. Aucun
              mot de passe à retenir : dès que votre session est ouverte sur cet
              appareil, vous arrivez directement sur l’atelier.
            </span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-[#ffdad6] text-[#93000a] text-xs font-medium"
          >
            {error}
          </div>
        )}

        {isWrongAccount ? (
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={handleSwitchAccount}
              className="min-h-[48px] w-full rounded-xl bg-[#9f3c16] hover:bg-[#bf542c] disabled:opacity-60 text-white font-display text-sm font-bold transition-colors flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Changement de compte...'
                  : 'Changer de compte Google'}
              </span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogleSignIn}
            className="min-h-[48px] w-full rounded-xl bg-[#9f3c16] hover:bg-[#bf542c] disabled:opacity-60 text-white font-display text-sm font-bold transition-colors flex items-center justify-center gap-2.5 shadow-xs"
          >
            <svg
              aria-hidden="true"
              className="w-4 h-4 shrink-0"
              viewBox="0 0 24 24"
            >
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.98h5.27c-.23 1.22-.92 2.25-1.97 2.94v2.44h3.19c1.86-1.72 2.93-4.25 2.93-7.24 0-.69-.06-1.36-.18-2.01l-.07-.11Z"
              />
              <path
                fill="currentColor"
                d="M12.18 22c2.67 0 4.91-.88 6.55-2.39l-3.19-2.44c-.88.59-2.01.94-3.36.94-2.58 0-4.77-1.74-5.55-4.08H3.33v2.52A9.99 9.99 0 0 0 12.18 22Z"
              />
              <path
                fill="currentColor"
                d="M6.63 14.03a5.98 5.98 0 0 1 0-3.82V7.69H3.33a9.99 9.99 0 0 0 0 8.86l3.3-2.52Z"
              />
              <path
                fill="currentColor"
                d="M12.18 6.13c1.45 0 2.75.5 3.78 1.48l2.83-2.83C17.09 3.19 14.85 2.24 12.18 2.24A9.99 9.99 0 0 0 3.33 7.69l3.3 2.52c.78-2.34 2.97-4.08 5.55-4.08Z"
              />
            </svg>
            <span>
              {submitting
                ? 'Connexion en cours...'
                : 'Continuer avec Google'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onBackToStore}
          className="min-h-[40px] text-xs font-semibold text-[#57423b] hover:text-[#1b1b1e] flex items-center justify-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Retour au catalogue public</span>
        </button>
      </div>
    </div>
  );
};
