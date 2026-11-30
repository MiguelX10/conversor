import { ShieldCheck, UserPlus } from 'lucide-react';
import { MonetizationService } from '../services/monetizationService';

interface UsageBannerProps {
  onShowLogin: () => void;
  isRegistered: boolean;
  userUid?: string;
}

// Aviso honesto del límite diario. Solo aplica a lo que se convierte en el
// servidor; las herramientas "En tu navegador" no tienen límite.
export default function UsageBanner({ onShowLogin, isRegistered, userUid }: UsageBannerProps) {
  const state = MonetizationService.getMonetizationState(isRegistered, userUid);
  if (state.remainingConversions > 0) return null;

  return (
    <div
      className="flex w-fit flex-wrap items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs sm:text-sm"
      style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-secondary)', color: 'var(--text-secondary)' }}
      role="status"
    >
      <ShieldCheck className="h-4 w-4 text-emerald-500" />
      <span>
        {isRegistered
          ? 'Usaste tus conversiones en la nube de hoy. Las herramientas «En tu navegador» siguen sin límite.'
          : 'Usaste tu conversión en la nube de hoy. Inicia sesión para tener 3 al día.'}
      </span>
      {!isRegistered && (
        <button type="button" onClick={onShowLogin} className="btn-primary !rounded-lg !px-3 !py-1.5 text-xs sm:text-sm">
          <UserPlus className="h-3.5 w-3.5" />
          Iniciar sesión
        </button>
      )}
    </div>
  );
}
