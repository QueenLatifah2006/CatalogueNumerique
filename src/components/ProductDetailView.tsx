import React, { useState, useRef } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Heart,
  Headphones,
  Maximize2,
  MessageCircle,
  Ruler,
  Share2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { BoutiqueSettings, Product } from '../types/catalog';
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  copyProductImageToClipboard,
  downloadProductVisual,
  fetchProductImageFile,
  formatFcfa,
  getOptimizedImageUrl,
  getProductPermalink,
} from '../utils/whatsapp';
import { ProductImage } from './MaisonKLogo';

interface ProductDetailViewProps {
  product: Product;
  isFavorite: boolean;
  settings: BoutiqueSettings;
  onToggleFavorite: (productId: string) => void;
  onShowToast: (message: string) => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  isFavorite,
  settings,
  onToggleFavorite,
  onShowToast,
}) => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [selectedColorIndex, setSelectedColorIndex] = useState(0);
  const [selectedSize, setSelectedSize] = useState<string>(
    product.sizes[1] || product.sizes[0] || ''
  );
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [showZoomModal, setShowZoomModal] = useState(false);
  const touchStartX = useRef(0);

  const images = product.images.length > 0 ? product.images : [''];
  const totalSlides = images.length;
  const activeColor = product.colors[selectedColorIndex] || null;
  const currentImage = images[currentSlide] || images[0] || '';

  const whatsappMessage = buildWhatsAppOrderMessage(
    product,
    activeColor?.name,
    selectedSize || undefined,
    currentImage
  );
  const whatsappUrl = buildWhatsAppUrl(settings.whatsappNumber, whatsappMessage);
  const permalink = getProductPermalink(product.ref);

  const goToSlide = (idx: number) => {
    const safeIdx = (idx + totalSlides) % totalSlides;
    setCurrentSlide(safeIdx);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.changedTouches[0].screenX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const touchEndX = e.changedTouches[0].screenX;
    if (touchEndX < touchStartX.current - 40 && currentSlide < totalSlides - 1) {
      goToSlide(currentSlide + 1);
    } else if (touchEndX > touchStartX.current + 40 && currentSlide > 0) {
      goToSlide(currentSlide - 1);
    }
  };

  const handleDownload = async () => {
    if (images[currentSlide]) {
      await downloadProductVisual(images[currentSlide], product.ref);
    }
    onShowToast(`Visuel HD ${product.ref} enregistré pour partage`);
  };

  const handleCopyPhoto = async () => {
    if (!currentImage) {
      onShowToast('Aucune photo disponible à copier');
      return;
    }
    const ok = await copyProductImageToClipboard(
      getOptimizedImageUrl(currentImage, 'detail')
    );
    if (ok) {
      onShowToast('Photo copiée ! Collez-la (Ctrl+V) dans WhatsApp.');
    } else {
      await handleDownload();
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        if (currentImage && typeof navigator.canShare === 'function') {
          const file = await fetchProductImageFile(
            getOptimizedImageUrl(currentImage, 'detail'),
            product.ref
          );
          if (file && navigator.canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: `${product.name} | ${settings.boutiqueName}`,
              text: whatsappMessage,
            });
            return;
          }
        }
        await navigator.share({
          title: `${product.name} | ${settings.boutiqueName}`,
          text: whatsappMessage,
          url: currentImage || permalink,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(whatsappMessage);
      onShowToast('Message et lien photo copiés dans le presse-papier');
    } catch {
      onShowToast(`Lien prêt : ${currentImage || permalink}`);
    }
  };

  return (
    <div className="max-w-7xl mx-auto w-full px-0 sm:px-6 lg:px-8 pt-0 sm:pt-6 pb-28 sm:pb-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 lg:gap-10 items-start">
        {/* Left Column: Multi-Image Carousel */}
        <section
          aria-label="Galerie photo du produit"
          className="lg:col-span-6 lg:sticky lg:top-24 flex flex-col gap-3"
        >
          <div
            className="relative w-full aspect-[4/5] max-h-[580px] sm:rounded-2xl overflow-hidden bg-[#eae7eb] select-none"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <div
              className="flex w-full h-full transition-transform duration-500 ease-out"
              style={{ transform: `translateX(-${currentSlide * 100}%)` }}
            >
              {images.map((imgUrl, idx) => (
                <div key={idx} className="w-full h-full shrink-0 relative">
                  <ProductImage
                    src={imgUrl}
                    alt={`${product.name} — Vue ${idx + 1}`}
                    fallbackTitle={product.name}
                    variant="detail"
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
            </div>

            {/* Subtle top scrim */}
            <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/40 to-transparent pointer-events-none" />

            {/* Top controls */}
            <div className="absolute top-4 inset-x-4 flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-white/90 backdrop-blur-md text-[#1b1b1e] text-[11px] font-bold tracking-wider uppercase shadow-xs">
                HD 4K
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleFavorite(product.id)}
                  aria-label="Ajouter aux favoris"
                  className="w-11 h-11 rounded-full bg-white/90 backdrop-blur-md shadow-md flex items-center justify-center text-[#1b1b1e] hover:text-[#9f3c16] active:scale-95 transition-all"
                >
                  <Heart
                    className={`w-5 h-5 ${
                      isFavorite ? 'fill-[#9f3c16] text-[#9f3c16]' : ''
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  aria-label="Télécharger le visuel HD"
                  className="w-11 h-11 rounded-full bg-white/90 backdrop-blur-md shadow-md flex items-center justify-center text-[#1b1b1e] hover:text-[#9f3c16] active:scale-95 transition-all"
                >
                  <Download className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Carousel prev/next buttons */}
            {totalSlides > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => goToSlide(currentSlide - 1)}
                  aria-label="Photo précédente"
                  className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/85 backdrop-blur-md text-[#1b1b1e] items-center justify-center shadow-md hover:bg-white transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => goToSlide(currentSlide + 1)}
                  aria-label="Photo suivante"
                  className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/85 backdrop-blur-md text-[#1b1b1e] items-center justify-center shadow-md hover:bg-white transition-colors"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            {/* Bottom indicators & zoom trigger */}
            <div className="absolute bottom-4 inset-x-4 flex items-center justify-between">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-md text-white shadow-sm">
                <div className="flex items-center gap-1.5">
                  {images.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => goToSlide(idx)}
                      aria-label={`Aller à la photo ${idx + 1}`}
                      className={`rounded-full transition-all ${
                        idx === currentSlide
                          ? 'w-2.5 h-2 bg-white'
                          : 'w-1.5 h-1.5 bg-white/50'
                      }`}
                    />
                  ))}
                </div>
                <span className="w-[1px] h-3 bg-white/30" />
                <span className="text-[11px] font-semibold tabular-nums">
                  {currentSlide + 1}/{totalSlides}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowZoomModal(true)}
                className="px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-md text-white text-[11px] font-medium flex items-center gap-1.5 hover:bg-black/75 transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Zoom HD</span>
              </button>
            </div>
          </div>

          {/* Thumbnail Strip */}
          {totalSlides > 1 && (
            <div className="hidden sm:grid grid-cols-4 gap-2.5">
              {images.map((imgUrl, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => goToSlide(idx)}
                  className={`aspect-[4/5] rounded-xl overflow-hidden border-2 transition-all ${
                    idx === currentSlide
                      ? 'border-[#9f3c16] shadow-sm'
                      : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <ProductImage
                    src={imgUrl}
                    alt={`${product.name} miniature ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Right Column: Core Details, Selectors & WhatsApp Order */}
        <div className="lg:col-span-6 flex flex-col gap-4 px-4 sm:px-0 pt-5 lg:pt-0">
          {/* Meta & Title */}
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-[#57423b] min-w-0">
                <span className="font-semibold uppercase tracking-wide truncate">
                  {product.category}
                </span>
                {product.collection && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#8d4b00] font-semibold truncate">
                      {product.collection}
                    </span>
                  </>
                )}
              </div>
              <span className="shrink-0 px-2.5 py-0.5 rounded bg-[#e4e1e6] font-mono text-xs font-bold text-[#9f3c16] tabular-nums">
                {product.ref}
              </span>
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-2 mt-1">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1b1b1e] tracking-tight">
                {product.name}
              </h1>
              <span className="font-display text-xl sm:text-2xl font-bold text-[#9f3c16] tabular-nums">
                {formatFcfa(product.priceFcfa)}
              </span>
            </div>

            {/* Stock availability banner */}
            <div
              className={`mt-2 px-3.5 py-2.5 rounded-xl flex items-center gap-2.5 text-xs font-semibold ${
                product.stockStatus === 'out_of_stock'
                  ? 'bg-[#f0edf1] text-[#57423b]'
                  : product.stockStatus === 'low_stock'
                  ? 'bg-[#ffdcc3]/60 text-[#8d4b00]'
                  : 'bg-[#006d2f]/10 text-[#006d2f]'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                {product.stockStatus === 'out_of_stock'
                  ? 'Actuellement épuisé — Confection sur commande possible via WhatsApp'
                  : product.stockStatus === 'low_stock'
                  ? 'Dernières pièces disponibles en atelier'
                  : 'En stock boutique (Livraison express disponible)'}
              </span>
            </div>
          </section>

          {/* Color Selector */}
          {product.colors.length > 0 && (
            <section className="p-4 rounded-2xl bg-[#f6f2f7] border border-[#eae7eb]">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-[#1b1b1e] uppercase tracking-wider">
                  Couleur sélectionnée
                </span>
                <span className="text-xs font-semibold text-[#9f3c16]">
                  {activeColor?.name}
                </span>
              </div>
              <div className="flex items-center gap-3">
                {product.colors.map((color, idx) => {
                  const active = idx === selectedColorIndex;
                  return (
                    <button
                      key={color.name}
                      type="button"
                      aria-label={`Choisir la couleur ${color.name}`}
                      onClick={() => {
                        setSelectedColorIndex(idx);
                        onShowToast(`Teinte choisie : ${color.name}`);
                      }}
                      className={`w-12 h-12 rounded-full p-1 transition-all active:scale-95 ${
                        active
                          ? 'bg-[#e4e1e6] ring-2 ring-[#9f3c16]'
                          : 'bg-transparent hover:bg-[#eae7eb]'
                      }`}
                    >
                      <span
                        className="w-full h-full rounded-full flex items-center justify-center shadow-inner border border-black/10"
                        style={{ backgroundColor: color.hex }}
                      >
                        {active && <Check className="w-4 h-4 text-white drop-shadow" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Size Selector */}
          <section className="py-1">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-[#1b1b1e] uppercase tracking-wider">
                  Taille
                </span>
                <span className="text-xs text-[#57423b]">
                  (Standard Francophone)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowSizeGuide(true)}
                className="flex items-center gap-1 text-[#9f3c16] text-xs font-semibold hover:underline min-h-[36px] px-1"
              >
                <Ruler className="w-4 h-4" />
                <span>Guide des mensurations</span>
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2.5">
              {(product.sizes.length > 0
                ? product.sizes
                : ['S', 'M', 'L', 'XL']
              ).map((size) => {
                const active = selectedSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => {
                      setSelectedSize(size);
                      onShowToast(`Taille sélectionnée : ${size}`);
                    }}
                    className={`min-h-[48px] rounded-xl font-display text-base font-bold flex items-center justify-center transition-all active:scale-95 ${
                      active
                        ? 'bg-[#9f3c16] text-white shadow-sm'
                        : 'bg-[#eae7eb] text-[#1b1b1e] hover:bg-[#e4e1e6]'
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Artisan Model Details */}
          <section className="p-4 sm:p-5 rounded-2xl bg-white border border-[#eae7eb] shadow-xs">
            <h2 className="font-display text-base font-bold text-[#1b1b1e] mb-2.5 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#9f3c16]" />
              <span>Confection &amp; Savoir-faire</span>
            </h2>
            {product.description && (
              <p className="text-sm text-[#57423b] leading-relaxed mb-4">
                {product.description}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              {product.fabrics.length > 0 && (
                <div className="p-3 rounded-xl bg-[#f6f2f7] flex flex-col gap-0.5">
                  <span className="text-[11px] text-[#8a726a] font-semibold uppercase">
                    Matière
                  </span>
                  <span className="text-xs font-bold text-[#1b1b1e]">
                    {product.fabrics.join(' · ')}
                  </span>
                </div>
              )}
              {product.cut && (
                <div className="p-3 rounded-xl bg-[#f6f2f7] flex flex-col gap-0.5">
                  <span className="text-[11px] text-[#8a726a] font-semibold uppercase">
                    Coupe
                  </span>
                  <span className="text-xs font-bold text-[#1b1b1e]">
                    {product.cut}
                  </span>
                </div>
              )}
              {product.finishes && (
                <div className="p-3 rounded-xl bg-[#f6f2f7] flex flex-col gap-0.5">
                  <span className="text-[11px] text-[#8a726a] font-semibold uppercase">
                    Finitions
                  </span>
                  <span className="text-xs font-bold text-[#1b1b1e]">
                    {product.finishes}
                  </span>
                </div>
              )}
              {product.care && (
                <div className="p-3 rounded-xl bg-[#f6f2f7] flex flex-col gap-0.5">
                  <span className="text-[11px] text-[#8a726a] font-semibold uppercase">
                    Entretien
                  </span>
                  <span className="text-xs font-bold text-[#1b1b1e]">
                    {product.care}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* High Conversion WhatsApp Order Block */}
          <section className="flex flex-col gap-3 pt-1">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[52px] w-full rounded-2xl bg-[#25D366] text-white flex items-center justify-center gap-2.5 px-5 py-3 shadow-md shadow-[#25D366]/20 hover:brightness-95 active:scale-[0.98] transition-all font-display text-base font-bold"
            >
              <MessageCircle className="w-5 h-5 shrink-0" />
              <span>
                {product.stockStatus === 'out_of_stock'
                  ? 'Demander un réassort sur WhatsApp'
                  : 'Commander sur WhatsApp'}
              </span>
            </a>

            {/* Live Message Preview */}
            <div className="p-3.5 rounded-xl bg-[#eae7eb]/70 flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs text-[#57423b]">
                <span className="font-semibold flex items-center gap-1.5">
                  <MessageCircle className="w-3.5 h-3.5 text-[#25D366]" />
                  Aperçu du message instantané
                </span>
                <span className="font-mono text-[11px] text-[#8a726a]">
                  {product.ref}
                </span>
              </div>
              <p className="text-xs text-[#1b1b1e] bg-white p-2.5 rounded-lg select-all font-mono leading-relaxed whitespace-pre-line break-all">
                « {whatsappMessage} »
              </p>
            </div>

            {/* Secondary Action Bar */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleCopyPhoto}
                className="min-h-[44px] px-2.5 py-2.5 rounded-xl bg-[#eae7eb] text-[#1b1b1e] hover:bg-[#e4e1e6] active:scale-95 transition-all flex items-center justify-center gap-1.5 text-xs font-semibold"
              >
                <Copy className="w-4 h-4 shrink-0" />
                <span className="truncate">Copier photo</span>
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="min-h-[44px] px-2.5 py-2.5 rounded-xl bg-[#eae7eb] text-[#1b1b1e] hover:bg-[#e4e1e6] active:scale-95 transition-all flex items-center justify-center gap-1.5 text-xs font-semibold"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span className="truncate">Télécharger</span>
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="min-h-[44px] px-2.5 py-2.5 rounded-xl bg-[#eae7eb] text-[#1b1b1e] hover:bg-[#e4e1e6] active:scale-95 transition-all flex items-center justify-center gap-1.5 text-xs font-semibold"
              >
                <Share2 className="w-4 h-4 shrink-0" />
                <span className="truncate">Partager</span>
              </button>
            </div>
          </section>

          {/* Safe Transaction Footer */}
          <section className="p-4 rounded-2xl bg-[#f6f2f7] border border-[#eae7eb] flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-[#006d2f]/10 flex items-center justify-center text-[#006d2f] shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-[#1b1b1e]">
                  Zéro transaction à risque en ligne
                </h3>
                <p className="text-xs text-[#57423b] leading-relaxed mt-0.5">
                  Commandez sans carte bancaire ni intermédiaire. Votre commande
                  est vérifiée et préparée directement avec notre atelier.
                </p>
              </div>
            </div>

            <div className="h-[1px] bg-[#eae7eb]" />

            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-[#9f3c16]/10 flex items-center justify-center text-[#9f3c16] shrink-0">
                <Headphones className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-[#1b1b1e]">
                  Conseiller dédié sur-mesure
                </h3>
                <p className="text-xs text-[#57423b] leading-relaxed mt-0.5">
                  Échangez immédiatement avec notre styliste WhatsApp pour valider
                  la coupe, ajuster vos mensurations ou planifier un essayage.
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Mobile Sticky Bottom WhatsApp Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 pb-safe bg-[#fbf8fc]/95 backdrop-blur-xl border-t border-[#dec0b7]/40 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <div className="flex flex-col min-w-0">
            <span className="font-display text-sm font-bold text-[#1b1b1e] tabular-nums truncate">
              {formatFcfa(product.priceFcfa)}
            </span>
            <span className="text-[11px] text-[#57423b] truncate">
              {activeColor ? `${activeColor.name} · ` : ''}
              {selectedSize ? `T.${selectedSize}` : product.ref}
            </span>
          </div>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#25D366] text-white font-display text-sm font-bold flex items-center justify-center gap-2 shadow-sm active:scale-98 transition-transform whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>Commander WhatsApp</span>
          </a>
        </div>
      </div>

      {/* Size Guide Modal */}
      {showSizeGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1b1b1e]/50 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Guide des mensurations"
          onClick={() => setShowSizeGuide(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-5 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#1b1b1e]">
                Guide des mensurations
              </h3>
              <button
                type="button"
                onClick={() => setShowSizeGuide(false)}
                aria-label="Fermer"
                className="w-9 h-9 rounded-full bg-[#f0edf1] flex items-center justify-center text-[#1b1b1e]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#57423b]">
              Correspondance standard francophone (mesures en centimètres) :
            </p>
            <div className="overflow-hidden rounded-xl border border-[#eae7eb]">
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="bg-[#f6f2f7] text-[#57423b] font-semibold">
                  <tr>
                    <th className="py-2.5 px-3">Taille</th>
                    <th className="py-2.5 px-3">Équiv. FR</th>
                    <th className="py-2.5 px-3">Poitrine</th>
                    <th className="py-2.5 px-3">Hanches</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eae7eb]">
                  {[
                    ['S', '36 - 38', '84 - 88 cm', '90 - 94 cm'],
                    ['M', '40 - 42', '92 - 96 cm', '98 - 102 cm'],
                    ['L', '44', '100 - 104 cm', '106 - 110 cm'],
                    ['XL', '46 - 48', '108 - 114 cm', '114 - 120 cm'],
                    ['XXL', '50 - 52', '116 - 122 cm', '122 - 128 cm'],
                  ].map((row) => (
                    <tr key={row[0]} className="bg-white">
                      <td className="py-2.5 px-3 font-bold text-[#9f3c16]">
                        {row[0]}
                      </td>
                      <td className="py-2.5 px-3 text-[#1b1b1e]">{row[1]}</td>
                      <td className="py-2.5 px-3 text-[#57423b]">{row[2]}</td>
                      <td className="py-2.5 px-3 text-[#57423b]">{row[3]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button
              type="button"
              onClick={() => setShowSizeGuide(false)}
              className="min-h-[44px] w-full rounded-xl bg-[#9f3c16] text-white font-display text-sm font-bold"
            >
              Compris
            </button>
          </div>
        </div>
      )}

      {/* HD Zoom Lightbox Modal */}
      {showZoomModal && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowZoomModal(false)}
        >
          <button
            type="button"
            onClick={() => setShowZoomModal(false)}
            aria-label="Fermer le zoom"
            className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25"
          >
            <X className="w-6 h-6" />
          </button>
          <div
            className="max-w-2xl w-full max-h-[82vh] aspect-[4/5] rounded-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <ProductImage
              src={images[currentSlide]}
              alt={product.name}
              variant="detail"
              className="w-full h-full object-contain"
            />
          </div>
          <p className="text-white/80 text-xs mt-3 font-mono">
            {product.name} · {product.ref} ({currentSlide + 1}/{totalSlides})
          </p>
        </div>
      )}
    </div>
  );
};
