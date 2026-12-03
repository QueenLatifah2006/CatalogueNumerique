import React from 'react';
import { Heart, MessageCircle, Trash2, ArrowRight } from 'lucide-react';
import { BoutiqueSettings, Product } from '../types/catalog';
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  formatFcfa,
} from '../utils/whatsapp';
import { ProductImage } from './MaisonKLogo';

interface FavoritesViewProps {
  products: Product[];
  favorites: string[];
  settings: BoutiqueSettings;
  onSelectProduct: (product: Product) => void;
  onToggleFavorite: (productId: string) => void;
  onBackToCatalog: () => void;
}

export const FavoritesView: React.FC<FavoritesViewProps> = ({
  products,
  favorites,
  settings,
  onSelectProduct,
  onToggleFavorite,
  onBackToCatalog,
}) => {
  const favProducts = products.filter(
    (p) => favorites.includes(p.id) && p.publishStatus === 'published'
  );

  const bulkWhatsAppMessage =
    favProducts.length > 0
      ? `Bonjour ${settings.boutiqueName}, voici ma sélection coup de cœur (${favProducts.length} articles) :\n` +
        favProducts
          .map(
            (p) =>
              `- ${p.name} (Réf ${p.ref}, ${formatFcfa(p.priceFcfa)})`
          )
          .join('\n') +
        `\nPouvez-vous me confirmer leur disponibilité ?`
      : '';

  const bulkWhatsAppUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    bulkWhatsAppMessage
  );

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-6 pb-24 md:pb-12 flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#eae7eb] pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1b1b1e]">
            Mes Favoris
          </h1>
          <p className="text-sm text-[#57423b] mt-0.5 tabular-nums">
            {favProducts.length} modèle{favProducts.length > 1 ? 's' : ''}{' '}
            enregistré{favProducts.length > 1 ? 's' : ''} pour votre sélection
          </p>
        </div>

        {favProducts.length > 0 && (
          <a
            href={bulkWhatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#25D366] text-white font-display text-sm font-bold flex items-center justify-center gap-2 shadow-sm hover:brightness-95 transition-all whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Envoyer ma sélection sur WhatsApp</span>
          </a>
        )}
      </div>

      {favProducts.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#eae7eb] p-10 text-center flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-[#ffdbcf] flex items-center justify-center text-[#9f3c16]">
            <Heart className="w-6 h-6" />
          </div>
          <h2 className="font-display text-lg font-bold text-[#1b1b1e]">
            Aucun favori pour le moment
          </h2>
          <p className="text-sm text-[#57423b] max-w-md">
            Touchez le cœur sur vos pièces préférées du catalogue pour préparer
            votre commande groupée ou retrouver facilement vos modèles.
          </p>
          <button
            type="button"
            onClick={onBackToCatalog}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#9f3c16] text-white font-display text-sm font-semibold flex items-center gap-2 hover:bg-[#bf542c] transition-colors"
          >
            <span>Découvrir le catalogue</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {favProducts.map((product) => {
            const waUrl = buildWhatsAppUrl(
              settings.whatsappNumber,
              buildWhatsAppOrderMessage(
                product,
                product.colors[0]?.name,
                product.sizes[0]
              )
            );
            return (
              <article
                key={product.id}
                onClick={() => onSelectProduct(product)}
                className="bg-white border border-[#eae7eb] rounded-2xl p-3.5 flex gap-3.5 shadow-xs hover:shadow-md transition-all cursor-pointer"
              >
                <div className="w-24 h-32 rounded-xl overflow-hidden bg-[#eae7eb] shrink-0">
                  <ProductImage
                    src={product.images[0]}
                    alt={product.name}
                    fallbackTitle={product.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex flex-col justify-between flex-1 min-w-0">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#9f3c16] tabular-nums">
                        {product.ref}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(product.id);
                        }}
                        aria-label="Retirer des favoris"
                        className="w-8 h-8 -mt-1 -mr-1 rounded-full flex items-center justify-center text-[#57423b] hover:text-[#ba1a1a] hover:bg-[#ffdad6]/40 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <h3 className="font-display text-base font-bold text-[#1b1b1e] truncate mt-0.5">
                      {product.name}
                    </h3>
                    <p className="text-xs text-[#57423b] truncate">
                      {product.fabricNote}
                    </p>
                    <p className="font-display text-sm font-bold text-[#1b1b1e] mt-1.5 tabular-nums">
                      {formatFcfa(product.priceFcfa)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="flex-1 min-h-[38px] px-3 rounded-lg bg-[#25D366] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:brightness-95 transition-all"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Commander</span>
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
