import React, { useMemo, useState, useRef, useEffect } from 'react';
import {
  Search,
  X,
  MessageCircle,
  Share2,
  SlidersHorizontal,
  ArrowUpDown,
  ChevronDown,
  Heart,
  Download,
  Bell,
  ShieldCheck,
  Truck,
  Headphones,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  History,
} from 'lucide-react';
import {
  BoutiqueSettings,
  FabricType,
  GenderFilter,
  Product,
  ProductCategory,
} from '../types/catalog';
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  downloadProductVisual,
  formatFcfa,
} from '../utils/whatsapp';
import { AdvancedFilters } from './FilterDrawer';
import { ProductImage } from './MaisonKLogo';

export type SortOption =
  | 'Nouveautés'
  | 'Populaires'
  | 'Disponibles'
  | 'Prix croissant'
  | 'Prix décroissant';

interface CatalogViewProps {
  products: Product[];
  favorites: string[];
  settings: BoutiqueSettings;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  advancedFilters: AdvancedFilters;
  onResetAdvancedFilters: () => void;
  onOpenFilterDrawer: () => void;
  onSelectProduct: (product: Product) => void;
  onToggleFavorite: (productId: string) => void;
  onShowToast: (message: string) => void;
}

const GENDERS: GenderFilter[] = ['Tous', 'Femme', 'Homme', 'Mixte'];

const SORT_OPTIONS: SortOption[] = [
  'Nouveautés',
  'Populaires',
  'Disponibles',
  'Prix croissant',
  'Prix décroissant',
];

export const CatalogView: React.FC<CatalogViewProps> = ({
  products,
  favorites,
  settings,
  searchInputRef,
  advancedFilters,
  onResetAdvancedFilters,
  onOpenFilterDrawer,
  onSelectProduct,
  onToggleFavorite,
  onShowToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGender, setSelectedGender] = useState<GenderFilter>('Tous');
  const [selectedCategory, setSelectedCategory] = useState<'Tous' | ProductCategory>('Tous');
  const [selectedFabric, setSelectedFabric] = useState<'Tous les tissus' | FabricType>(
    'Tous les tissus'
  );
  const [sortBy, setSortBy] = useState<SortOption>('Nouveautés');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (sortRef.current && !sortRef.current.contains(event.target as Node)) {
        setSortMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const publishedProducts = useMemo(
    () => products.filter((p) => p.publishStatus === 'published'),
    [products]
  );

  const dynamicCategories = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const p of publishedProducts) {
      const c = p.category?.trim();
      if (c && !seen.has(c)) {
        seen.add(c);
        list.push(c);
      }
    }
    return list;
  }, [publishedProducts]);

  const dynamicFabrics = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const p of publishedProducts) {
      for (const f of p.fabrics || []) {
        const cleaned = f.trim();
        if (cleaned && !seen.has(cleaned)) {
          seen.add(cleaned);
          list.push(cleaned);
        }
      }
    }
    return list;
  }, [publishedProducts]);

  useEffect(() => {
    if (
      selectedCategory !== 'Tous' &&
      !dynamicCategories.includes(selectedCategory)
    ) {
      setSelectedCategory('Tous');
    }
  }, [dynamicCategories, selectedCategory]);

  useEffect(() => {
    if (
      selectedFabric !== 'Tous les tissus' &&
      !dynamicFabrics.includes(selectedFabric)
    ) {
      setSelectedFabric('Tous les tissus');
    }
  }, [dynamicFabrics, selectedFabric]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = publishedProducts.filter((p) => {
      if (selectedGender !== 'Tous' && p.gender !== selectedGender) return false;
      if (selectedCategory !== 'Tous' && p.category !== selectedCategory) return false;
      if (
        selectedFabric !== 'Tous les tissus' &&
        !p.fabrics.includes(selectedFabric)
      ) {
        return false;
      }
      if (
        advancedFilters.stockOnly !== 'all' &&
        p.stockStatus !== advancedFilters.stockOnly
      ) {
        return false;
      }
      if (
        advancedFilters.size !== 'all' &&
        !p.sizes.includes(advancedFilters.size)
      ) {
        return false;
      }
      if (
        advancedFilters.collection !== 'all' &&
        p.collection !== advancedFilters.collection
      ) {
        return false;
      }
      if (q) {
        const haystack = [
          p.name,
          p.ref,
          p.category,
          p.fabricNote,
          p.description,
          ...p.fabrics,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'Populaires') {
        return b.popularityScore - a.popularityScore;
      }
      if (sortBy === 'Disponibles') {
        const rank = { available: 0, low_stock: 1, out_of_stock: 2 };
        return rank[a.stockStatus] - rank[b.stockStatus];
      }
      if (sortBy === 'Prix croissant') {
        return (a.priceFcfa ?? 9999999) - (b.priceFcfa ?? 9999999);
      }
      if (sortBy === 'Prix décroissant') {
        return (b.priceFcfa ?? -1) - (a.priceFcfa ?? -1);
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [
    publishedProducts,
    searchQuery,
    selectedGender,
    selectedCategory,
    selectedFabric,
    advancedFilters,
    sortBy,
  ]);

  const activeAdvancedCount =
    (advancedFilters.stockOnly !== 'all' ? 1 : 0) +
    (advancedFilters.size !== 'all' ? 1 : 0) +
    (advancedFilters.collection !== 'all' ? 1 : 0);

  const hasAnyFilter =
    searchQuery.trim() !== '' ||
    selectedGender !== 'Tous' ||
    selectedCategory !== 'Tous' ||
    selectedFabric !== 'Tous les tissus' ||
    activeAdvancedCount > 0;

  const resetAllFilters = () => {
    setSearchQuery('');
    setSelectedGender('Tous');
    setSelectedCategory('Tous');
    setSelectedFabric('Tous les tissus');
    onResetAdvancedFilters();
    onShowToast('Filtres réinitialisés');
  };

  const handleShareCatalog = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${settings.boutiqueName} — Catalogue Collection`,
          text: `Découvrez la nouvelle collection haute confection ${settings.boutiqueName || 'La Maison de la Broderie'}.`,
          url,
        });
        return;
      } catch {
        // User cancelled or unsupported
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      onShowToast('Lien du catalogue copié dans le presse-papier');
    } catch {
      onShowToast('Catalogue prêt pour le partage');
    }
  };

  const handleDownloadVisual = async (
    e: React.MouseEvent,
    product: Product
  ) => {
    e.stopPropagation();
    const img = product.images[0];
    if (img) {
      await downloadProductVisual(img, product.ref);
    }
    onShowToast(`Photo ${product.ref} enregistrée pour partage direct`);
  };

  const heroWhatsAppUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    `Bonjour ${settings.boutiqueName}, je découvre votre Nouvelle Collection Éphémère et souhaite des renseignements.`
  );

  const stylistWhatsAppUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    `Bonjour ${settings.boutiqueName}, j'ai une question sur vos disponibilités et tailles.`
  );

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4 pb-24 md:pb-12 flex flex-col gap-5 sm:gap-7">
      {/* Hero / Collection Banner Section */}
      <section aria-label="Collection mise en avant">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#9f3c16] via-[#bf542c] to-[#8d4b00] text-white p-5 sm:p-8 lg:p-10 shadow-md">
          <div className="absolute -right-12 -bottom-12 w-56 h-56 rounded-full bg-white/10 blur-2xl pointer-events-none" />
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 relative z-10">
            <div className="flex flex-col gap-2.5 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs text-white/90 font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#66ff8e]" />
                  {settings.city
                    ? `Localisée à ${settings.city}${
                        settings.countryCode ? ` (${settings.countryCode})` : ''
                      }`
                    : 'Localisée à Yaoundé'}
                </span>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
                Catalogue {settings.boutiqueName}
              </h1>

              <p className="text-sm sm:text-base text-white/90 max-w-xl leading-relaxed">
                Haute couture sénégalaise.
              </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <a
                href={heroWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 sm:flex-initial min-h-[44px] px-5 py-2.5 rounded-xl bg-[#25D366] text-white flex items-center justify-center gap-2 font-display text-sm font-bold shadow-sm hover:brightness-95 active:scale-[0.98] transition-all whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>Commander en 1 clic</span>
              </a>
              <button
                type="button"
                onClick={handleShareCatalog}
                aria-label="Partager le catalogue"
                className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-white/15 backdrop-blur-md text-white flex items-center justify-center hover:bg-white/25 active:scale-95 transition-all"
              >
                <Share2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Search & Filter Controls */}
      <section aria-label="Recherche et filtres" className="flex flex-col gap-3.5">
        {/* Search + Gender Row on Desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          <div className="lg:col-span-7 relative flex items-center">
            <Search className="w-4 h-4 absolute left-3.5 text-[#57423b] pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher par nom, catégorie, tissu ou référence..."
              className="w-full h-12 pl-10 pr-10 rounded-xl bg-white border border-[#eae7eb] text-[#1b1b1e] placeholder:text-[#8a726a] text-sm shadow-xs focus:outline-none focus:border-[#9f3c16] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Effacer la recherche"
                className="absolute right-2 w-8 h-8 flex items-center justify-center rounded-full text-[#57423b] hover:bg-[#f0edf1]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Gender Segmented Bar */}
          <div className="lg:col-span-5 flex items-center p-1 rounded-xl bg-[#f6f2f7] border border-[#dec0b7]/40 gap-1">
            {GENDERS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setSelectedGender(g)}
                className={`flex-1 min-h-[38px] py-1.5 px-3 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                  selectedGender === g
                    ? 'bg-white text-[#9f3c16] shadow-xs'
                    : 'text-[#57423b] hover:text-[#1b1b1e]'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        {/* Category Buttons Carousel (only shown when categories exist) */}
        {dynamicCategories.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
            {(['Tous', ...dynamicCategories] as const).map((cat) => {
              const count =
                cat === 'Tous'
                  ? publishedProducts.length
                  : publishedProducts.filter((p) => p.category === cat).length;
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`shrink-0 min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 border ${
                    active
                      ? 'bg-[#9f3c16] text-white border-[#9f3c16] shadow-xs'
                      : 'bg-white text-[#1b1b1e] border-[#eae7eb] hover:border-[#dec0b7]'
                  }`}
                >
                  <span>{cat}</span>
                  <span
                    className={`tabular-nums text-[11px] ${
                      active ? 'text-white/85' : 'text-[#8a726a]'
                    }`}
                  >
                    ({count})
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Fabrics Row (only shown when fabrics exist) */}
        {dynamicFabrics.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#8d4b00]">
                Matières &amp; Tissus
              </span>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
              {(['Tous les tissus', ...dynamicFabrics] as const).map((fab) => {
                const active = selectedFabric === fab;
                return (
                  <button
                    key={fab}
                    type="button"
                    onClick={() => setSelectedFabric(fab)}
                    className={`shrink-0 min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap border ${
                      active
                        ? 'bg-[#ffdcc3] text-[#2f1500] border-[#8d4b00]/30 font-semibold'
                        : 'bg-white text-[#57423b] border-[#eae7eb] hover:text-[#1b1b1e]'
                    }`}
                  >
                    {fab}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Controls: Advanced Filter Trigger + Active Filter Chips + Sort Dropdown */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar flex-1">
            <button
              type="button"
              onClick={onOpenFilterDrawer}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#eae7eb] text-[#1b1b1e] text-xs font-semibold flex items-center gap-2 hover:border-[#dec0b7] transition-colors shrink-0 whitespace-nowrap"
            >
              <SlidersHorizontal className="w-4 h-4 text-[#9f3c16]" />
              <span>Filtres</span>
              {activeAdvancedCount > 0 && (
                <span className="w-5 h-5 rounded-full bg-[#9f3c16] text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                  {activeAdvancedCount}
                </span>
              )}
            </button>

            {selectedCategory !== 'Tous' && (
              <button
                type="button"
                onClick={() => setSelectedCategory('Tous')}
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#f0edf1] text-[#1b1b1e] text-xs font-medium flex items-center gap-1.5 shrink-0 whitespace-nowrap"
              >
                <span>{selectedCategory}</span>
                <X className="w-3.5 h-3.5 text-[#57423b]" />
              </button>
            )}

            {advancedFilters.stockOnly !== 'all' && (
              <button
                type="button"
                onClick={onResetAdvancedFilters}
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#f0edf1] text-[#1b1b1e] text-xs font-medium flex items-center gap-1.5 shrink-0 whitespace-nowrap"
              >
                <span>
                  {advancedFilters.stockOnly === 'available'
                    ? 'Disponible'
                    : advancedFilters.stockOnly === 'low_stock'
                    ? 'Dernières pièces'
                    : 'Épuisé'}
                </span>
                <X className="w-3.5 h-3.5 text-[#57423b]" />
              </button>
            )}

            {hasAnyFilter && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-xs font-semibold text-[#9f3c16] hover:underline px-1.5 shrink-0 whitespace-nowrap"
              >
                Tout effacer
              </button>
            )}
          </div>

          {/* Sort Dropdown */}
          <div className="relative shrink-0" ref={sortRef}>
            <button
              type="button"
              onClick={() => setSortMenuOpen((o) => !o)}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#eae7eb] text-[#1b1b1e] text-xs font-semibold flex items-center gap-1.5 hover:border-[#dec0b7] transition-colors whitespace-nowrap"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-[#57423b]" />
              <span>{sortBy}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#57423b]" />
            </button>

            {sortMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-48 rounded-xl bg-white border border-[#eae7eb] p-1.5 shadow-xl z-30 flex flex-col gap-0.5">
                {SORT_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setSortBy(opt);
                      setSortMenuOpen(false);
                      onShowToast(`Tri mis à jour : ${opt}`);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                      sortBy === opt
                        ? 'text-[#9f3c16] bg-[#ffdbcf]/50 font-semibold'
                        : 'text-[#1b1b1e] hover:bg-[#f0edf1]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Product Grid */}
      <section aria-label="Liste des articles">
        {publishedProducts.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#eae7eb] p-10 text-center flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-[#f6f2f7] flex items-center justify-center text-[#9f3c16]">
              <Sparkles className="w-6 h-6" />
            </div>
            <h2 className="font-display text-lg font-bold text-[#1b1b1e]">
              Catalogue en cours de préparation
            </h2>
            <p className="text-sm text-[#57423b] max-w-md">
              Aucun article n’est encore publié pour le moment. Contactez-nous
              directement sur WhatsApp pour toute demande ou commande sur mesure.
            </p>
            <a
              href={stylistWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#25D366] text-white text-sm font-semibold inline-flex items-center gap-2 hover:brightness-95 transition-all"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Contacter sur WhatsApp</span>
            </a>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#eae7eb] p-10 text-center flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-[#f6f2f7] flex items-center justify-center text-[#9f3c16]">
              <Sparkles className="w-6 h-6" />
            </div>
            <h2 className="font-display text-lg font-bold text-[#1b1b1e]">
              Aucun modèle trouvé
            </h2>
            <p className="text-sm text-[#57423b] max-w-md">
              Essayez d’élargir vos critères de recherche ou de réinitialiser les
              filtres actifs pour découvrir toute la collection.
            </p>
            <button
              type="button"
              onClick={resetAllFilters}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#9f3c16] text-white text-sm font-semibold hover:bg-[#bf542c] transition-colors"
            >
              Voir tout le catalogue
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {filteredProducts.map((product) => {
              const isFav = favorites.includes(product.id);
              const isOut = product.stockStatus === 'out_of_stock';
              const isLow = product.stockStatus === 'low_stock';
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
                  className={`flex flex-col bg-white rounded-2xl overflow-hidden border border-[#eae7eb] shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group ${
                    isOut ? 'opacity-90' : ''
                  }`}
                >
                  {/* 4:5 Portrait Image Box */}
                  <div className="relative w-full aspect-[4/5] bg-[#eae7eb] overflow-hidden">
                    <ProductImage
                      src={product.images[0]}
                      alt={product.name}
                      fallbackTitle={product.name}
                      className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                        isOut ? 'grayscale-[30%]' : ''
                      }`}
                    />

                    {/* Availability Indicator (Accessible text + color) */}
                    <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 items-start">
                      {isOut ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/95 backdrop-blur-sm text-[#57423b] text-[11px] font-bold shadow-xs">
                          <History className="w-3 h-3" />
                          Épuisé
                        </span>
                      ) : isLow ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FEFCE8]/95 backdrop-blur-sm text-[#8d4b00] text-[11px] font-bold shadow-xs">
                          <AlertTriangle className="w-3 h-3" />
                          Dernières pièces
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F0FDF4]/95 backdrop-blur-sm text-[#006d2f] text-[11px] font-bold shadow-xs">
                          <CheckCircle2 className="w-3 h-3" />
                          Disponible
                        </span>
                      )}

                      {product.isFavoritePick && !isOut && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#ffdcc3]/95 text-[#2f1500] text-[11px] font-semibold shadow-xs">
                          Coup de cœur
                        </span>
                      )}
                    </div>

                    {/* Top-right Quick Actions */}
                    <div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5">
                      <button
                        type="button"
                        aria-label={
                          isFav
                            ? `Retirer ${product.name} des favoris`
                            : `Ajouter ${product.name} aux favoris`
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(product.id);
                        }}
                        className="w-9 h-9 rounded-full bg-white/90 backdrop-blur-md text-[#1b1b1e] flex items-center justify-center shadow-xs hover:scale-105 active:scale-95 transition-transform"
                      >
                        <Heart
                          className={`w-4 h-4 ${
                            isFav ? 'fill-[#9f3c16] text-[#9f3c16]' : ''
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        aria-label={`Télécharger le visuel ${product.ref}`}
                        onClick={(e) => handleDownloadVisual(e, product)}
                        className="w-9 h-9 rounded-full bg-white/90 backdrop-blur-md text-[#1b1b1e] flex items-center justify-center shadow-xs hover:scale-105 active:scale-95 transition-transform"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Quick WhatsApp Order or Alert Button */}
                    {isOut ? (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`Alerte réassort WhatsApp pour ${product.name}`}
                        className="absolute bottom-2.5 right-2.5 min-h-[36px] px-2.5 rounded-full bg-[#1b1b1e]/90 text-white text-[11px] font-semibold flex items-center gap-1 shadow-md hover:bg-[#1b1b1e] active:scale-95 transition-all"
                      >
                        <Bell className="w-3.5 h-3.5" />
                        <span>Alerter</span>
                      </a>
                    ) : (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`Commander ${product.name} par WhatsApp`}
                        className="absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-[#25D366] text-white flex items-center justify-center shadow-md hover:brightness-95 active:scale-95 transition-all"
                      >
                        <MessageCircle className="w-5 h-5" />
                      </a>
                    )}
                  </div>

                  {/* Card Details */}
                  <div className="p-3 sm:p-4 flex flex-col flex-1 justify-between gap-2">
                    <div>
                      <div className="flex items-center justify-between gap-1.5 text-[11px] text-[#57423b]">
                        <span className="font-mono tabular-nums font-medium">
                          {product.ref}
                        </span>
                        <span className="truncate font-medium text-[#8d4b00]">
                          {product.fabrics[0] || product.category}
                        </span>
                      </div>

                      <h3 className="font-display text-sm sm:text-base font-semibold text-[#1b1b1e] line-clamp-1 mt-1 group-hover:text-[#9f3c16] transition-colors">
                        {product.name}
                      </h3>

                      <p className="text-xs text-[#57423b] line-clamp-1 mt-0.5">
                        {product.fabricNote}
                      </p>
                    </div>

                    <div className="pt-1.5 border-t border-[#f0edf1] flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#1b1b1e] tabular-nums">
                        {formatFcfa(product.priceFcfa)}
                      </span>

                      <div className="flex items-center gap-1.5">
                        {product.colors.slice(0, 2).map((c) => (
                          <span
                            key={c.name}
                            title={c.name}
                            className="w-3 h-3 rounded-full ring-1 ring-[#dec0b7]"
                            style={{ backgroundColor: c.hex }}
                          />
                        ))}
                        {product.sizes.length > 0 && (
                          <span className="text-[11px] font-semibold text-[#57423b] tabular-nums ml-0.5">
                            {product.sizes.slice(0, 3).join(' · ')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Reassuring Brand Footnote & Micro-Guarantees */}
      <section aria-label="Garanties boutique" className="pt-2">
        <div className="rounded-2xl bg-[#f6f2f7] border border-[#eae7eb] p-5 sm:p-6 flex flex-col gap-3 text-center items-center">
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-medium text-[#57423b]">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#006d2f]" />
              Sans compte requis
            </span>
            <span aria-hidden="true">·</span>
            <span className="flex items-center gap-1.5">
              <MessageCircle className="w-4 h-4 text-[#25D366]" />
              WhatsApp direct
            </span>
            <span aria-hidden="true">·</span>
            <span className="flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-[#9f3c16]" />
              Livraison CEMAC &amp; UEMOA
            </span>
          </div>

          <p className="text-xs sm:text-sm text-[#57423b] leading-relaxed max-w-2xl">
            Catalogue numérique direct boutique · Commandes, conseils
            personnalisés et réservations d’essayages via WhatsApp officiel ·
            Paiement sécurisé à la livraison ou Mobile Money (Orange / MTN).
          </p>

          <a
            href={stylistWhatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white border border-[#dec0b7]/60 text-[#1b1b1e] text-xs font-semibold flex items-center gap-2 hover:bg-[#eae7eb] transition-colors"
          >
            <Headphones className="w-4 h-4 text-[#9f3c16]" />
            <span>Poser une question à la styliste</span>
          </a>
        </div>
      </section>
    </div>
  );
};
