import React, { useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FileEdit,
  History,
  MessageCircle,
  MoreVertical,
  Package,
  PlusCircle,
  RotateCcw,
  Search,
  Settings,
  ShoppingBag,
  Trash2,
  Upload,
  AlertTriangle,
  Zap,
  X,
} from 'lucide-react';
import {
  AuditEntry,
  BoutiqueSettings,
  Product,
} from '../types/catalog';
import { formatFcfa } from '../utils/whatsapp';
import { ProductImage } from './MaisonKLogo';

type AdminFilterTab =
  | 'all'
  | 'published'
  | 'available'
  | 'out_of_stock'
  | 'draft'
  | 'archived';

interface AdminDashboardViewProps {
  products: Product[];
  settings: BoutiqueSettings;
  auditLog: AuditEntry[];
  confirmationMessage?: {
    type: 'added' | 'deleted';
    title: string;
    detail: string;
  } | null;
  onDismissConfirmation?: () => void;
  onUpdateSettings: (next: BoutiqueSettings) => void;
  onAddArticle: () => void;
  onEditArticle: (product: Product) => void;
  onViewPublicProduct: (product: Product) => void;
  onToggleStockRush: (productId: string) => void;
  onTogglePublish: (productId: string) => void;
  onRestoreArchived: (productId: string) => void;
  onArchiveArticle: (productId: string) => void;
  onDuplicateArticle: (product: Product) => void;
  onDeleteArticle: (productId: string) => void | Promise<void>;
  onShowToast: (message: string) => void;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  products,
  settings,
  auditLog,
  confirmationMessage,
  onDismissConfirmation,
  onUpdateSettings,
  onAddArticle,
  onEditArticle,
  onViewPublicProduct,
  onToggleStockRush,
  onTogglePublish,
  onRestoreArchived,
  onArchiveArticle,
  onDuplicateArticle,
  onDeleteArticle,
  onShowToast,
}) => {
  const [showSettings, setShowSettings] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState<BoutiqueSettings>(settings);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<AdminFilterTab>('all');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [pendingDeleteProduct, setPendingDeleteProduct] =
    useState<Product | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [newTagInput, setNewTagInput] = useState<{
    categories: string;
    fabrics: string;
    embroideries: string;
    sizes: string;
  }>({ categories: '', fabrics: '', embroideries: '', sizes: '' });

  const counts = useMemo(() => {
    const published = products.filter((p) => p.publishStatus === 'published');
    return {
      all: products.length,
      published: published.length,
      available: published.filter((p) => p.stockStatus !== 'out_of_stock').length,
      outOfStock: published.filter((p) => p.stockStatus === 'out_of_stock').length,
      draft: products.filter((p) => p.publishStatus === 'draft').length,
      archived: products.filter((p) => p.publishStatus === 'archived').length,
    };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products
      .filter((p) => {
        if (statusFilter === 'published' && p.publishStatus !== 'published')
          return false;
        if (
          statusFilter === 'available' &&
          (p.publishStatus !== 'published' || p.stockStatus === 'out_of_stock')
        )
          return false;
        if (
          statusFilter === 'out_of_stock' &&
          (p.publishStatus !== 'published' || p.stockStatus !== 'out_of_stock')
        )
          return false;
        if (statusFilter === 'draft' && p.publishStatus !== 'draft') return false;
        if (statusFilter === 'archived' && p.publishStatus !== 'archived')
          return false;
        if (q) {
          const match =
            p.name.toLowerCase().includes(q) ||
            p.ref.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const ta = new Date(a.createdAt).getTime();
        const tb = new Date(b.createdAt).getTime();
        return sortOrder === 'desc' ? tb - ta : ta - tb;
      });
  }, [products, searchQuery, statusFilter, sortOrder]);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings(settingsDraft);
    setShowSettings(false);
    onShowToast('Paramètres de la boutique enregistrés');
  };

  const tabs: Array<{ id: AdminFilterTab; label: string; count: number }> = [
    { id: 'all', label: 'Tous', count: counts.all },
    { id: 'published', label: 'Publiés', count: counts.published },
    { id: 'available', label: 'Disponibles', count: counts.available },
    { id: 'out_of_stock', label: 'Épuisés', count: counts.outOfStock },
    { id: 'draft', label: 'Brouillons', count: counts.draft },
    { id: 'archived', label: 'Archivés', count: counts.archived },
  ];

  const latestAudit = auditLog[0];

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4 pb-24 md:pb-12 flex flex-col gap-5">
      {/* Confirmation Banner (Ajout / Suppression) */}
      {confirmationMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-2xl p-3.5 sm:p-4 border flex items-start justify-between gap-3 shadow-xs ${
            confirmationMessage.type === 'deleted'
              ? 'bg-[#fff5f5] border-[#ba1a1a]/25 text-[#1b1b1e]'
              : 'bg-[#ecfdf3] border-[#006d2f]/25 text-[#1b1b1e]'
          }`}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                confirmationMessage.type === 'deleted'
                  ? 'bg-[#ffdad6] text-[#ba1a1a]'
                  : 'bg-[#5dfd8a]/35 text-[#006d2f]'
              }`}
            >
              {confirmationMessage.type === 'deleted' ? (
                <Trash2 className="w-4 h-4" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#1b1b1e]">
                {confirmationMessage.title}
              </p>
              <p className="text-xs text-[#57423b] mt-0.5">
                {confirmationMessage.detail}
              </p>
            </div>
          </div>
          {onDismissConfirmation && (
            <button
              type="button"
              onClick={onDismissConfirmation}
              aria-label="Fermer la confirmation"
              className="w-8 h-8 rounded-full bg-white/80 hover:bg-white flex items-center justify-center text-[#57423b] shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Admin Profile Header & Settings Drawer */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between bg-[#f6f2f7] border border-[#eae7eb] p-3.5 sm:p-4 rounded-2xl">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-full bg-[#bf542c] flex items-center justify-center text-white font-display text-sm font-bold shrink-0">
              {settings.adminInitials}
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display text-base font-bold text-[#1b1b1e] truncate">
                  {settings.adminName}
                </span>
                <span className="text-[11px] font-bold text-[#9f3c16] uppercase">
                  Admin
                </span>
              </div>
              <div className="text-xs text-[#57423b] truncate">
                {settings.city
                  ? `Catalogue synchronisé · ${settings.city}`
                  : settings.whatsappDisplay
                  ? `WhatsApp · ${settings.whatsappDisplay}`
                  : 'Configurez vos coordonnées dans Réglages'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setSettingsDraft(settings);
              setShowSettings((s) => !s);
            }}
            aria-label="Paramètres Boutique"
            className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-white border border-[#eae7eb] hover:bg-[#eae7eb] text-[#1b1b1e] flex items-center gap-2 text-xs font-semibold transition-colors"
          >
            <Settings className="w-4 h-4" />
            <span className="hidden sm:inline">Réglages</span>
          </button>
        </div>

        {/* Settings Sheet */}
        {showSettings && (
          <form
            onSubmit={handleSaveSettings}
            className="bg-white border border-[#dec0b7] rounded-2xl p-4 sm:p-5 flex flex-col gap-4 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-sm font-bold text-[#1b1b1e]">
                  Configuration Commerciale
                </h2>
                <p className="text-xs text-[#57423b]">
                  Numéro WhatsApp utilisé sur toutes les fiches produits
                </p>
              </div>
              <span className="text-xs font-semibold text-[#006d2f]">
                WhatsApp Validé · {settings.currency}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="flex flex-col gap-1 text-xs">
                <span className="font-semibold text-[#57423b]">
                  Nom de la boutique
                </span>
                <input
                  type="text"
                  value={settingsDraft.boutiqueName}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      boutiqueName: e.target.value,
                    })
                  }
                  className="h-10 px-3 rounded-xl bg-[#f6f2f7] border border-[#eae7eb] text-sm text-[#1b1b1e]"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs">
                <span className="font-semibold text-[#57423b]">
                  Numéro WhatsApp (indicatif sans +)
                </span>
                <input
                  type="text"
                  value={settingsDraft.whatsappNumber}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '');
                    setSettingsDraft({
                      ...settingsDraft,
                      whatsappNumber: digits,
                      whatsappDisplay: digits ? `+${digits}` : '',
                    });
                  }}
                  placeholder="ex: indicatif + numéro"
                  className="h-10 px-3 rounded-xl bg-[#f6f2f7] border border-[#eae7eb] text-sm font-mono text-[#1b1b1e]"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs">
                <span className="font-semibold text-[#57423b]">Villes</span>
                <input
                  type="text"
                  value={settingsDraft.city}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, city: e.target.value })
                  }
                  placeholder="ex: Douala · Dakar"
                  className="h-10 px-3 rounded-xl bg-[#f6f2f7] border border-[#eae7eb] text-sm text-[#1b1b1e]"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs">
                <span className="font-semibold text-[#57423b]">
                  Nom responsable
                </span>
                <input
                  type="text"
                  value={settingsDraft.adminName}
                  onChange={(e) => {
                    const val = e.target.value;
                    const initials = val
                      .trim()
                      .split(/\s+/)
                      .map((w) => w[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase();
                    setSettingsDraft({
                      ...settingsDraft,
                      adminName: val,
                      adminInitials: initials || 'MK',
                    });
                  }}
                  placeholder="ex: Nom de la gérante"
                  className="h-10 px-3 rounded-xl bg-[#f6f2f7] border border-[#eae7eb] text-sm text-[#1b1b1e]"
                />
              </label>
            </div>

            <div className="border-t border-[#eae7eb] pt-4 flex flex-col gap-3">
              <div>
                <h3 className="font-display text-xs font-bold text-[#1b1b1e] uppercase tracking-wider">
                  Filtres &amp; Attributs du catalogue
                </h3>
                <p className="text-[11px] text-[#57423b]">
                  Définissez vos propres catégories, matières, broderies et tailles
                  disponibles lors de l’ajout d’articles.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(
                  [
                    {
                      key: 'categories',
                      label: 'Catégories',
                      placeholder: 'ex: Robes, Boubous, Accessoires...',
                    },
                    {
                      key: 'fabrics',
                      label: 'Matières & Tissus',
                      placeholder: 'ex: Bazin, Soie, Lin...',
                    },
                    {
                      key: 'embroideries',
                      label: 'Broderies & Finitions',
                      placeholder: 'ex: Broderie main, Uni...',
                    },
                    {
                      key: 'sizes',
                      label: 'Tailles',
                      placeholder: 'ex: S, M, L, XL, Unique...',
                    },
                  ] as const
                ).map((group) => {
                  const list = settingsDraft[group.key] || [];
                  const draftVal = newTagInput[group.key];
                  const addTag = () => {
                    const cleaned = draftVal.trim();
                    if (!cleaned) return;
                    if (
                      !list.some(
                        (item) => item.toLowerCase() === cleaned.toLowerCase()
                      )
                    ) {
                      setSettingsDraft({
                        ...settingsDraft,
                        [group.key]: [...list, cleaned],
                      });
                    }
                    setNewTagInput((prev) => ({ ...prev, [group.key]: '' }));
                  };

                  return (
                    <div
                      key={group.key}
                      className="p-3 rounded-xl bg-[#f6f2f7] border border-[#eae7eb] flex flex-col gap-2"
                    >
                      <span className="text-xs font-semibold text-[#1b1b1e]">
                        {group.label} ({list.length})
                      </span>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={draftVal}
                          onChange={(e) =>
                            setNewTagInput((prev) => ({
                              ...prev,
                              [group.key]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addTag();
                            }
                          }}
                          placeholder={group.placeholder}
                          className="flex-1 h-9 px-2.5 rounded-lg bg-white border border-[#eae7eb] text-xs text-[#1b1b1e]"
                        />
                        <button
                          type="button"
                          onClick={addTag}
                          className="h-9 px-3 rounded-lg bg-[#9f3c16] text-white text-xs font-semibold shrink-0"
                        >
                          Ajouter
                        </button>
                      </div>
                      {list.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {list.map((tag) => (
                            <span
                              key={tag}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#eae7eb] text-[11px] font-medium text-[#1b1b1e]"
                            >
                              <span>{tag}</span>
                              <button
                                type="button"
                                aria-label={`Supprimer ${tag}`}
                                onClick={() =>
                                  setSettingsDraft({
                                    ...settingsDraft,
                                    [group.key]: list.filter((t) => t !== tag),
                                  })
                                }
                                className="text-[#8a726a] hover:text-[#ba1a1a]"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="min-h-[40px] px-4 rounded-xl bg-[#f0edf1] text-[#1b1b1e] text-xs font-semibold"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-xl bg-[#9f3c16] text-white text-xs font-bold"
              >
                Enregistrer les réglages
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Inventory KPIs */}
      <section aria-label="État du catalogue">
        <div className="flex items-center justify-between mb-2.5">
          <h1 className="font-display text-lg font-bold text-[#1b1b1e]">
            État du Catalogue
          </h1>
          <span className="text-xs text-[#57423b]">Mise à jour instantanée</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <div className="col-span-2 sm:col-span-1 bg-[#eae7eb]/70 border border-[#eae7eb] p-3.5 rounded-2xl flex items-center sm:flex-col sm:items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-[#9f3c16]/10 text-[#9f3c16] flex items-center justify-center shrink-0">
                <Package className="w-4 h-4" />
              </div>
              <span className="text-xs font-medium text-[#57423b]">
                Total catalogue
              </span>
            </div>
            <span className="font-display text-xl font-bold text-[#1b1b1e] tabular-nums">
              {counts.all} articles
            </span>
          </div>

          <div className="bg-white border border-[#eae7eb] p-3.5 rounded-2xl flex flex-col justify-between gap-1">
            <div className="flex items-center justify-between text-[#006d2f]">
              <span className="text-xs font-medium text-[#57423b]">Publiés</span>
              <Eye className="w-4 h-4" />
            </div>
            <span className="font-display text-2xl font-bold text-[#1b1b1e] tabular-nums">
              {counts.published}
            </span>
          </div>

          <div className="bg-white border border-[#eae7eb] p-3.5 rounded-2xl flex flex-col justify-between gap-1">
            <div className="flex items-center justify-between text-[#006d2f]">
              <span className="text-xs font-medium text-[#57423b]">
                Disponibles
              </span>
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <span className="font-display text-2xl font-bold text-[#1b1b1e] tabular-nums">
              {counts.available}
            </span>
          </div>

          <div className="bg-white border border-[#eae7eb] p-3.5 rounded-2xl flex flex-col justify-between gap-1">
            <div className="flex items-center justify-between text-[#8d4b00]">
              <span className="text-xs font-medium text-[#57423b]">Épuisés</span>
              <AlertTriangle className="w-4 h-4" />
            </div>
            <span className="font-display text-2xl font-bold text-[#1b1b1e] tabular-nums">
              {counts.outOfStock}
            </span>
          </div>

          <div className="bg-white border border-[#eae7eb] p-3.5 rounded-2xl flex flex-col justify-between gap-1">
            <div className="flex items-center justify-between text-[#8a726a]">
              <span className="text-xs font-medium text-[#57423b]">
                Brouillons
              </span>
              <FileEdit className="w-4 h-4" />
            </div>
            <span className="font-display text-2xl font-bold text-[#1b1b1e] tabular-nums">
              {counts.draft}
            </span>
          </div>
        </div>
      </section>

      {/* Primary Add CTA + Rush Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
        <button
          type="button"
          onClick={onAddArticle}
          className="lg:col-span-5 min-h-[52px] px-5 bg-[#9f3c16] hover:bg-[#bf542c] text-white rounded-xl flex items-center justify-center gap-2 font-display text-sm font-bold shadow-sm active:scale-[0.99] transition-all"
        >
          <PlusCircle className="w-5 h-5" />
          <span>Ajouter un article au catalogue</span>
        </button>

        <div className="lg:col-span-7 bg-[#ffdcc3]/45 border border-[#8d4b00]/20 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Zap className="w-5 h-5 text-[#8d4b00] shrink-0" />
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-bold text-[#8d4b00]">
                Rush Vente WhatsApp
              </span>
              <span className="text-xs text-[#57423b] truncate">
                Basculez un article en rupture ou réassort en 1 clic
              </span>
            </div>
          </div>
          <span className="text-xs font-bold text-[#8d4b00] shrink-0">
            Actif
          </span>
        </div>
      </div>

      {/* Internal Search & Status Tabs */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8a726a]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher par nom, catégorie ou référence..."
              className="w-full h-11 pl-10 pr-4 bg-white border border-[#eae7eb] rounded-xl text-sm text-[#1b1b1e] placeholder:text-[#8a726a] focus:outline-none focus:border-[#9f3c16]"
            />
          </div>

          <button
            type="button"
            onClick={() =>
              setSortOrder((o) => (o === 'desc' ? 'asc' : 'desc'))
            }
            className="self-end sm:self-auto text-xs font-semibold text-[#9f3c16] hover:underline min-h-[36px] px-2"
          >
            Trier par date {sortOrder === 'desc' ? '↓' : '↑'}
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {tabs.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`shrink-0 min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap tabular-nums border ${
                  active
                    ? 'bg-[#9f3c16] text-white border-[#9f3c16]'
                    : 'bg-white text-[#57423b] border-[#eae7eb] hover:text-[#1b1b1e]'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>
      </section>

      {/* Admin Articles Grid */}
      <section aria-label="Articles du catalogue">
        {products.length === 0 ? (
          <div className="bg-white border border-[#eae7eb] rounded-2xl p-10 text-center flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-[#f6f2f7] flex items-center justify-center text-[#9f3c16]">
              <Package className="w-6 h-6" />
            </div>
            <h2 className="font-display text-base font-bold text-[#1b1b1e]">
              Aucun article enregistré
            </h2>
            <p className="text-xs text-[#57423b] max-w-md">
              Votre catalogue est vide. Commencez par ajouter votre premier modèle
              avec ses photos et ses disponibilités.
            </p>
            <button
              type="button"
              onClick={onAddArticle}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#9f3c16] text-white text-xs font-bold flex items-center gap-2 hover:bg-[#bf542c] transition-colors"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Ajouter un article</span>
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white border border-[#eae7eb] rounded-2xl p-8 text-center text-sm text-[#57423b]">
            Aucun article ne correspond à ce filtre.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredProducts.map((item) => {
              const isDraft = item.publishStatus === 'draft';
              const isArchived = item.publishStatus === 'archived';
              const isOut = item.stockStatus === 'out_of_stock';

              return (
                <article
                  key={item.id}
                  className={`bg-white border border-[#eae7eb] rounded-2xl p-3.5 flex flex-col justify-between gap-3 shadow-xs relative ${
                    isArchived ? 'opacity-80 bg-[#f6f2f7]' : ''
                  }`}
                >
                  <div className="flex gap-3">
                    <div className="relative w-20 h-24 rounded-xl overflow-hidden shrink-0 bg-[#eae7eb]">
                      <ProductImage
                        src={item.images[0]}
                        alt={item.name}
                        fallbackTitle={item.name}
                        className={`w-full h-full object-cover ${
                          isArchived ? 'grayscale' : ''
                        }`}
                      />
                      <span className="absolute top-1 left-1 bg-white/95 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold text-[#1b1b1e] tabular-nums">
                        {item.ref}
                      </span>
                    </div>

                    <div className="flex flex-col justify-between flex-1 min-w-0">
                      <div>
                        <div className="flex items-start justify-between gap-1">
                          <h3
                            className={`font-display text-sm sm:text-base font-bold text-[#1b1b1e] truncate ${
                              isArchived ? 'line-through' : ''
                            }`}
                          >
                            {item.name}
                          </h3>

                          <div className="relative">
                            <button
                              type="button"
                              aria-label="Menu d'options"
                              onClick={() =>
                                setOpenMenuId((cur) =>
                                  cur === item.id ? null : item.id
                                )
                              }
                              className="w-8 h-8 flex items-center justify-center rounded-lg text-[#57423b] hover:bg-[#f0edf1]"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>

                            {openMenuId === item.id && (
                              <div className="absolute right-0 mt-1 w-48 rounded-xl bg-white border border-[#eae7eb] shadow-xl p-1.5 z-30 flex flex-col text-xs">
                                {item.publishStatus === 'published' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      onViewPublicProduct(item);
                                    }}
                                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#f0edf1] flex items-center gap-2 text-[#1b1b1e]"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>Voir la fiche publique</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onDuplicateArticle(item);
                                  }}
                                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#f0edf1] flex items-center gap-2 text-[#1b1b1e]"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>Dupliquer le modèle</span>
                                </button>
                                {!isArchived && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      onArchiveArticle(item.id);
                                    }}
                                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#f0edf1] flex items-center gap-2 text-[#57423b]"
                                  >
                                    <Archive className="w-3.5 h-3.5" />
                                    <span>Archiver l’article</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setPendingDeleteProduct(item);
                                  }}
                                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#ffdad6]/50 flex items-center gap-2 text-[#ba1a1a]"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Supprimer</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        <p className="text-xs font-semibold text-[#57423b] tabular-nums mt-0.5">
                          {formatFcfa(item.priceFcfa)} · {item.category}
                        </p>
                      </div>

                      {/* Clean Status Text Metadata */}
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold mt-1">
                        {isArchived ? (
                          <span className="text-[#57423b]">
                            Archivé {item.archivedAt ? `(${item.archivedAt})` : ''}
                          </span>
                        ) : isDraft ? (
                          <span className="text-[#8d4b00]">
                            Brouillon{item.missingHint ? ` · ${item.missingHint}` : ''}
                          </span>
                        ) : (
                          <>
                            <span className="text-[#006d2f]">Publié</span>
                            <span aria-hidden="true" className="text-[#dec0b7]">
                              ·
                            </span>
                            <span
                              className={
                                isOut ? 'text-[#8d4b00]' : 'text-[#1b1b1e]'
                              }
                            >
                              {isOut
                                ? 'Épuisé'
                                : item.stockStatus === 'low_stock'
                                ? 'Dernières pièces'
                                : 'Disponible'}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Action Row */}
                  {isArchived ? (
                    <div className="pt-2 border-t border-[#eae7eb] flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#57423b]">
                        Masqué du catalogue public
                      </span>
                      <button
                        type="button"
                        onClick={() => onRestoreArchived(item.id)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white border border-[#dec0b7] text-[#1b1b1e] text-xs font-bold flex items-center gap-1.5 hover:bg-[#eae7eb] transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Restaurer</span>
                      </button>
                    </div>
                  ) : isDraft ? (
                    <div className="pt-2 border-t border-[#eae7eb] flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onEditArticle(item)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#f0edf1] text-[#1b1b1e] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#e4e1e6]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Modifier</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          item.images.length === 0 ||
                          !item.category.trim() ||
                          item.name.trim().length < 2
                            ? onEditArticle(item)
                            : onTogglePublish(item.id)
                        }
                        className="flex-1 min-h-[38px] px-3 py-1.5 rounded-lg bg-[#bf542c] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#9f3c16] transition-colors"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Compléter &amp; Publier</span>
                      </button>
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-[#eae7eb] flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditArticle(item)}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#f0edf1] text-[#1b1b1e] text-xs font-semibold hover:bg-[#e4e1e6] flex items-center gap-1"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Modifier</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onTogglePublish(item.id)}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#f0edf1] text-[#57423b] text-xs font-medium hover:text-[#ba1a1a] flex items-center gap-1"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Masquer</span>
                        </button>
                      </div>

                      {isOut ? (
                        <button
                          type="button"
                          onClick={() => onToggleStockRush(item.id)}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#006d2f] text-white text-xs font-bold flex items-center gap-1 hover:brightness-95 active:scale-95 transition-all"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>Réapprovisionner</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onToggleStockRush(item.id)}
                          title="Basculer instantanément en Épuisé"
                          className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#ffdcc3] text-[#2f1500] text-xs font-bold flex items-center gap-1 hover:bg-[#8d4b00] hover:text-white active:scale-95 transition-all"
                        >
                          <Zap className="w-3.5 h-3.5" />
                          <span>Rupture ?</span>
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Audit Log Section */}
      {latestAudit && (
        <section aria-label="Journal d'audit">
          <div className="bg-[#f6f2f7] border border-[#eae7eb] p-4 rounded-2xl flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-[#1b1b1e]">
                <History className="w-4 h-4 text-[#9f3c16]" />
                <span>Journal d’audit</span>
              </div>
              <button
                type="button"
                onClick={() => setShowAuditModal(true)}
                className="text-xs font-semibold text-[#9f3c16] hover:underline"
              >
                Voir l’historique ({auditLog.length})
              </button>
            </div>

            <div className="bg-white border border-[#eae7eb] p-3 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
              <span className="text-[#1b1b1e] font-medium">
                Dernière action : {latestAudit.action}{' '}
                <strong className="font-mono text-[#9f3c16]">
                  {latestAudit.ref}
                </strong>{' '}
                — {latestAudit.detail}
              </span>
              <span className="text-[#8a726a] shrink-0 tabular-nums">
                {latestAudit.actor} · {latestAudit.timestamp}
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Full Audit Modal */}
      {showAuditModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1b1b1e]/50 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowAuditModal(false)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl p-5 flex flex-col gap-4 max-h-[80vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#1b1b1e]">
                Historique des modifications
              </h3>
              <button
                type="button"
                onClick={() => setShowAuditModal(false)}
                aria-label="Fermer"
                className="w-9 h-9 rounded-full bg-[#f0edf1] flex items-center justify-center text-[#1b1b1e]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto divide-y divide-[#eae7eb]">
              {auditLog.map((entry) => (
                <div key={entry.id} className="py-3 flex flex-col gap-0.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#1b1b1e]">
                      {entry.action}{' '}
                      <span className="font-mono text-[#9f3c16]">
                        {entry.ref}
                      </span>
                    </span>
                    <span className="text-[#8a726a] tabular-nums">
                      {entry.timestamp}
                    </span>
                  </div>
                  <p className="text-xs text-[#57423b]">{entry.detail}</p>
                  <span className="text-[11px] text-[#8a726a]">
                    Par {entry.actor}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {/* Delete Confirmation Modal */}
      {pendingDeleteProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1b1b1e]/50 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            if (!isDeleting) setPendingDeleteProduct(null);
          }}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-5 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-full bg-[#ffdad6] text-[#ba1a1a] flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-base font-bold text-[#1b1b1e]">
                  Confirmer la suppression
                </h3>
                <p className="text-xs text-[#57423b] mt-1 leading-relaxed">
                  Voulez-vous vraiment supprimer le modèle{' '}
                  <strong className="text-[#1b1b1e]">
                    « {pendingDeleteProduct.name} »
                  </strong>{' '}
                  (<span className="font-mono">{pendingDeleteProduct.ref}</span>) ?
                  Cette action est définitive.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-xl bg-[#f6f2f7] border border-[#eae7eb]">
              <div className="w-12 h-14 rounded-lg overflow-hidden bg-[#eae7eb] shrink-0">
                <ProductImage
                  src={pendingDeleteProduct.images[0]}
                  alt={pendingDeleteProduct.name}
                  fallbackTitle={pendingDeleteProduct.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <p className="font-display text-xs font-bold text-[#1b1b1e] truncate">
                  {pendingDeleteProduct.name}
                </p>
                <p className="text-[11px] text-[#57423b] truncate">
                  {pendingDeleteProduct.ref} · {formatFcfa(pendingDeleteProduct.priceFcfa)}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setPendingDeleteProduct(null)}
                className="min-h-[42px] px-4 rounded-xl bg-[#eae7eb] hover:bg-[#e4e1e6] text-[#1b1b1e] text-xs font-semibold disabled:opacity-50"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={async () => {
                  const target = pendingDeleteProduct;
                  setIsDeleting(true);
                  try {
                    await onDeleteArticle(target.id);
                    setPendingDeleteProduct(null);
                  } finally {
                    setIsDeleting(false);
                  }
                }}
                className="min-h-[42px] px-4 rounded-xl bg-[#ba1a1a] hover:bg-[#93000a] text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isDeleting ? 'Suppression...' : 'Oui, supprimer'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
