import React from 'react';
import { ArrowLeft, Search, MessageCircle, LogOut, Store } from 'lucide-react';
import { AppView, BoutiqueSettings, Product } from '../types/catalog';
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
} from '../utils/whatsapp';
import { MaisonKLogo } from './MaisonKLogo';

interface AppHeaderProps {
  activeView: AppView;
  favoritesCount: number;
  settings: BoutiqueSettings;
  activeProduct?: Product | null;
  isAdminAuthenticated?: boolean;
  onNavigate: (view: AppView) => void;
  onBack: () => void;
  onFocusSearch: () => void;
  onAdminLogout?: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  activeView,
  favoritesCount,
  settings,
  activeProduct = null,
  isAdminAuthenticated = false,
  onNavigate,
  onBack,
  onFocusSearch,
  onAdminLogout,
}) => {
  const isAdminSpace = activeView === 'admin' || activeView === 'admin-form';
  const isSubView = activeView === 'detail' || activeView === 'admin-form';
  const subtitleMap: Record<AppView, string> = {
    catalogue: 'Catalogue',
    favoris: 'Sélection & Favoris',
    detail: 'Détail Article',
    admin: 'Espace Atelier',
    'admin-form': 'Édition Article',
  };

  const whatsappDirectUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    activeProduct
      ? buildWhatsAppOrderMessage(activeProduct)
      : `Bonsoir, je suis intéressé par vos modèles.`
  );

  return (
    <header className="fixed top-0 inset-x-0 z-40 pt-safe bg-[#fbf8fc]/90 backdrop-blur-xl border-b border-[#dec0b7]/40">
      <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sm:gap-8">
        {/* Left: Brand or Back + Brand */}
        <div className="flex items-center gap-2.5 min-w-0">
          {isSubView && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Retour"
              className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-full text-[#1b1b1e] hover:bg-[#eae7eb] hover:text-[#9f3c16] transition-colors shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('catalogue')}
            className="flex items-center gap-2.5 text-left min-w-0 group focus-visible:outline-2 focus-visible:outline-[#9f3c16] rounded-lg"
          >
            <MaisonKLogo className="w-8 h-8 shrink-0 transition-transform duration-200 group-hover:scale-105" />
            <div className="flex flex-col min-w-0">
              <span className="font-display text-base sm:text-lg font-bold tracking-tight text-[#1b1b1e] uppercase whitespace-nowrap leading-none">
                {settings.boutiqueName}
              </span>
              <span className="text-[11px] font-medium text-[#57423b] truncate mt-0.5">
                {subtitleMap[activeView]}
              </span>
            </div>
          </button>
        </div>

        {/* Center: Public Desktop Navigation (Zero Admin links visible to clients) */}
        {!isAdminSpace && (
          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#57423b]"
          >
            <button
              type="button"
              onClick={() => onNavigate('catalogue')}
              className={`py-1.5 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeView === 'catalogue' || activeView === 'detail'
                  ? 'text-[#9f3c16] border-[#9f3c16] font-semibold'
                  : 'border-transparent hover:text-[#1b1b1e]'
              }`}
            >
              Catalogue
            </button>
            <button
              type="button"
              onClick={() => onNavigate('favoris')}
              className={`py-1.5 whitespace-nowrap shrink-0 transition-colors border-b-2 tabular-nums ${
                activeView === 'favoris'
                  ? 'text-[#9f3c16] border-[#9f3c16] font-semibold'
                  : 'border-transparent hover:text-[#1b1b1e]'
              }`}
            >
              Favoris{favoritesCount > 0 ? ` (${favoritesCount})` : ''}
            </button>
          </nav>
        )}

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {isAdminSpace ? (
            <>
              <button
                type="button"
                onClick={() => onNavigate('catalogue')}
                className="min-h-[40px] px-3 rounded-xl bg-[#f0edf1] text-[#1b1b1e] hover:bg-[#e4e1e6] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Store className="w-4 h-4" />
                <span>Voir boutique</span>
              </button>
              {isAdminAuthenticated && onAdminLogout && (
                <button
                  type="button"
                  onClick={onAdminLogout}
                  aria-label="Se déconnecter de l'espace atelier"
                  className="min-h-[40px] px-3 rounded-xl bg-[#ffdad6]/60 text-[#93000a] hover:bg-[#ffdad6] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">Déconnexion</span>
                </button>
              )}
            </>
          ) : (
            <>
              {!isSubView && (
                <button
                  type="button"
                  onClick={onFocusSearch}
                  aria-label="Rechercher dans le catalogue"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#1b1b1e] hover:bg-[#eae7eb] hover:text-[#9f3c16] transition-colors"
                >
                  <Search className="w-5 h-5" />
                </button>
              )}
              <a
                href={whatsappDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Contact WhatsApp direct"
                className="min-w-[44px] min-h-[44px] sm:px-4 flex items-center justify-center gap-2 rounded-full bg-[#25D366] text-white font-display text-xs font-semibold hover:brightness-95 transition-all shadow-xs whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">WhatsApp</span>
              </a>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
