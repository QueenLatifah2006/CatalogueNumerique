import React from 'react';
import { Store, SlidersHorizontal, Heart } from 'lucide-react';
import { AppView } from '../types/catalog';

interface BottomNavProps {
  activeView: AppView;
  favoritesCount: number;
  activeFilterCount: number;
  onNavigate: (view: AppView) => void;
  onOpenFilters: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeView,
  favoritesCount,
  activeFilterCount,
  onNavigate,
  onOpenFilters,
}) => {
  // Hide bottom tab bar on detail PDP and inside private /atelier admin views
  if (
    activeView === 'detail' ||
    activeView === 'admin' ||
    activeView === 'admin-form'
  ) {
    return null;
  }

  return (
    <nav
      aria-label="Navigation mobile"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 pb-safe bg-[#fbf8fc]/92 backdrop-blur-xl border-t border-[#dec0b7]/40 shadow-[0_-2px_12px_rgba(0,0,0,0.05)]"
    >
      <div className="grid grid-cols-3 items-center h-16 px-2">
        <button
          type="button"
          onClick={() => onNavigate('catalogue')}
          className={`flex flex-col items-center justify-center min-h-[44px] transition-colors ${
            activeView === 'catalogue'
              ? 'text-[#9f3c16] font-semibold'
              : 'text-[#57423b]'
          }`}
        >
          <Store className="w-5 h-5" />
          <span className="text-[11px] mt-1 leading-none">Catalogue</span>
        </button>

        <button
          type="button"
          onClick={onOpenFilters}
          className="relative flex flex-col items-center justify-center min-h-[44px] text-[#57423b] hover:text-[#9f3c16] transition-colors"
        >
          <div className="relative">
            <SlidersHorizontal className="w-5 h-5" />
            {activeFilterCount > 0 && (
              <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#9f3c16] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {activeFilterCount}
              </span>
            )}
          </div>
          <span className="text-[11px] mt-1 leading-none">Filtres</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('favoris')}
          className={`relative flex flex-col items-center justify-center min-h-[44px] transition-colors ${
            activeView === 'favoris'
              ? 'text-[#9f3c16] font-semibold'
              : 'text-[#57423b]'
          }`}
        >
          <div className="relative">
            <Heart
              className={`w-5 h-5 ${
                activeView === 'favoris' ? 'fill-[#9f3c16]' : ''
              }`}
            />
            {favoritesCount > 0 && (
              <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#9f3c16] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {favoritesCount}
              </span>
            )}
          </div>
          <span className="text-[11px] mt-1 leading-none">Favoris</span>
        </button>
      </div>
    </nav>
  );
};
