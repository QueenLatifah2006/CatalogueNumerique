import React from 'react';
import { X, RotateCcw } from 'lucide-react';
import { ProductSize, StockStatus } from '../types/catalog';

export interface AdvancedFilters {
  stockOnly: 'all' | StockStatus;
  size: 'all' | ProductSize;
  collection: string;
}

interface FilterDrawerProps {
  isOpen: boolean;
  filters: AdvancedFilters;
  collections: string[];
  sizes: string[];
  resultCount: number;
  onChange: (next: AdvancedFilters) => void;
  onResetAll: () => void;
  onClose: () => void;
}

export const FilterDrawer: React.FC<FilterDrawerProps> = ({
  isOpen,
  filters,
  collections,
  sizes,
  resultCount,
  onChange,
  onResetAll,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1b1b1e]/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Filtres avancés du catalogue"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-[#fbf8fc] rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-[#dec0b7] rounded-full mx-auto mt-3" />

        <div className="flex items-center justify-between px-5 py-4 border-b border-[#eae7eb]">
          <div>
            <h2 className="font-display text-lg font-bold text-[#1b1b1e]">
              Filtres du catalogue
            </h2>
            <p className="text-xs text-[#57423b] tabular-nums">
              {resultCount} modèle{resultCount > 1 ? 's' : ''} correspondant
              {resultCount > 1 ? 's' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer les filtres"
            className="w-10 h-10 rounded-full bg-[#eae7eb] flex items-center justify-center text-[#1b1b1e] hover:bg-[#e4e1e6] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-6">
          {/* Availability */}
          <div>
            <h3 className="font-display text-sm font-semibold text-[#1b1b1e] mb-2.5">
              Disponibilité en boutique
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: 'all', label: 'Tous les statuts' },
                { value: 'available', label: 'Disponible' },
                { value: 'low_stock', label: 'Dernières pièces' },
                { value: 'out_of_stock', label: 'Épuisé (Réassort)' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    onChange({
                      ...filters,
                      stockOnly: opt.value as AdvancedFilters['stockOnly'],
                    })
                  }
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold text-left transition-all border ${
                    filters.stockOnly === opt.value
                      ? 'bg-[#9f3c16] text-white border-[#9f3c16]'
                      : 'bg-white text-[#1b1b1e] border-[#eae7eb] hover:border-[#dec0b7]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sizes */}
          {sizes.length > 0 && (
            <div>
              <h3 className="font-display text-sm font-semibold text-[#1b1b1e] mb-2.5">
                Taille souhaitée
              </h3>
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                <button
                  type="button"
                  onClick={() => onChange({ ...filters, size: 'all' })}
                  className={`min-h-[44px] rounded-xl text-xs font-bold transition-all border ${
                    filters.size === 'all'
                      ? 'bg-[#9f3c16] text-white border-[#9f3c16]'
                      : 'bg-white text-[#1b1b1e] border-[#eae7eb] hover:border-[#dec0b7]'
                  }`}
                >
                  Toutes
                </button>
                {sizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onChange({ ...filters, size: s })}
                    className={`min-h-[44px] rounded-xl text-xs font-bold transition-all border ${
                      filters.size === s
                        ? 'bg-[#9f3c16] text-white border-[#9f3c16]'
                        : 'bg-white text-[#1b1b1e] border-[#eae7eb] hover:border-[#dec0b7]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Collection */}
          {collections.length > 0 && (
            <div>
              <h3 className="font-display text-sm font-semibold text-[#1b1b1e] mb-2.5">
                Collection &amp; Capsule
              </h3>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => onChange({ ...filters, collection: 'all' })}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold text-left border transition-colors ${
                    filters.collection === 'all'
                      ? 'bg-[#ffdbcf] text-[#390c00] border-[#9f3c16]/30'
                      : 'bg-white text-[#1b1b1e] border-[#eae7eb]'
                  }`}
                >
                  Toutes les collections
                </button>
                {collections.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => onChange({ ...filters, collection: col })}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold text-left border transition-colors ${
                      filters.collection === col
                        ? 'bg-[#ffdbcf] text-[#390c00] border-[#9f3c16]/30'
                        : 'bg-white text-[#1b1b1e] border-[#eae7eb]'
                    }`}
                  >
                    {col}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-[#eae7eb] bg-white flex items-center gap-3">
          <button
            type="button"
            onClick={onResetAll}
            className="min-h-[44px] px-4 rounded-xl bg-[#f0edf1] text-[#1b1b1e] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#e4e1e6] transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Réinitialiser</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#9f3c16] text-white font-display text-sm font-bold hover:bg-[#bf542c] transition-colors tabular-nums"
          >
            Afficher {resultCount} article{resultCount > 1 ? 's' : ''}
          </button>
        </div>
      </div>
    </div>
  );
};
