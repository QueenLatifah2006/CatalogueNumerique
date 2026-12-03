import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Eye,
  FileEdit,
  Link as LinkIcon,
  Loader2,
  MessageCircle,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BoutiqueSettings,
  EmbroideryType,
  FabricType,
  Product,
  ProductCategory,
  ProductColor,
  ProductSize,
  PublishStatus,
  StockStatus,
} from '../types/catalog';
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  formatFcfa,
  getProductPermalink,
} from '../utils/whatsapp';
import { ProductImage } from './MaisonKLogo';

interface CatalogTaxonomyOptions {
  categories: string[];
  fabrics: string[];
  embroideries: string[];
  sizes: string[];
}

interface AdminArticleFormViewProps {
  editingProduct: Product | null;
  existingRefs: string[];
  settings: BoutiqueSettings;
  catalogOptions: CatalogTaxonomyOptions;
  cloudinaryConfigured?: boolean;
  onRegisterOption: (
    group: 'categories' | 'fabrics' | 'embroideries' | 'sizes',
    value: string
  ) => Promise<void> | void;
  onUploadImage: (
    dataUrl: string
  ) => Promise<{ url?: string; storage?: string; error?: string }>;
  onSaveProduct: (product: Product, isNew: boolean) => Promise<boolean> | boolean;
  onCancel: () => void;
  onViewPublicProduct: (product: Product) => void;
  onShowToast: (message: string) => void;
}

export const AdminArticleFormView: React.FC<AdminArticleFormViewProps> = ({
  editingProduct,
  existingRefs,
  settings,
  catalogOptions,
  cloudinaryConfigured = false,
  onRegisterOption,
  onUploadImage,
  onSaveProduct,
  onCancel,
  onViewPublicProduct,
  onShowToast,
}) => {
  const isEditing = Boolean(editingProduct);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const generateUniqueRef = () => {
    let candidate = '';
    do {
      const num = Math.floor(100 + Math.random() * 900);
      candidate = `MK-MOD-${num}`;
    } while (existingRefs.includes(candidate));
    return candidate;
  };

  const [name, setName] = useState(editingProduct?.name || '');
  const [refCode, setRefCode] = useState(editingProduct?.ref || '');
  const [category, setCategory] = useState<ProductCategory>(
    editingProduct?.category || ''
  );
  const [gender, setGender] = useState<'Femme' | 'Homme' | 'Mixte'>(
    editingProduct?.gender || 'Femme'
  );
  const [collection, setCollection] = useState(
    editingProduct?.collection || ''
  );
  const [priceOnRequest, setPriceOnRequest] = useState(
    editingProduct ? editingProduct.priceFcfa === null : false
  );
  const [priceFcfa, setPriceFcfa] = useState<string>(
    editingProduct?.priceFcfa ? String(editingProduct.priceFcfa) : ''
  );
  const [description, setDescription] = useState(
    editingProduct?.description || ''
  );
  const [cut, setCut] = useState(editingProduct?.cut || '');
  const [finishes, setFinishes] = useState(editingProduct?.finishes || '');
  const [care, setCare] = useState(editingProduct?.care || '');
  const [fabrics, setFabrics] = useState<FabricType[]>(
    editingProduct?.fabrics || []
  );
  const [embroidery, setEmbroidery] = useState<EmbroideryType>(
    editingProduct?.embroidery || ''
  );
  const [sizes, setSizes] = useState<ProductSize[]>(
    editingProduct?.sizes || []
  );
  const [colors, setColors] = useState<ProductColor[]>(
    editingProduct?.colors || []
  );
  const [images, setImages] = useState<string[]>(editingProduct?.images || []);
  const [stockStatus, setStockStatus] = useState<StockStatus>(
    editingProduct?.stockStatus || 'available'
  );
  const [publishStatus, setPublishStatus] = useState<PublishStatus>(
    editingProduct?.publishStatus || 'published'
  );

  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [newFabricInput, setNewFabricInput] = useState('');
  const [newEmbroideryInput, setNewEmbroideryInput] = useState('');
  const [newSizeInput, setNewSizeInput] = useState('');

  const [showPresetModal, setShowPresetModal] = useState(false);
  const [customUrlInput, setCustomUrlInput] = useState('');
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#9f3c16');
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [publishedSuccessProduct, setPublishedSuccessProduct] =
    useState<Product | null>(null);
  const [pendingAddConfirm, setPendingAddConfirm] = useState<{
    product: Product;
    mode: 'publish' | 'draft';
  } | null>(null);
  const [isConfirmingAdd, setIsConfirmingAdd] = useState(false);

  const isRefUnique = useMemo(() => {
    const cleaned = refCode.trim().toUpperCase();
    if (!cleaned) return false;
    if (editingProduct && editingProduct.ref.toUpperCase() === cleaned)
      return true;
    return !existingRefs.some((r) => r.toUpperCase() === cleaned);
  }, [refCode, existingRefs, editingProduct]);

  const rg01Criteria = useMemo(() => {
    const hasPhoto = images.length > 0;
    const hasName = name.trim().length >= 2;
    const hasUniqueRef = isRefUnique;
    const hasVariants =
      category.trim().length > 0; // Pour réactiver les critères obligatoires : && sizes.length > 0 && fabrics.length > 0
    const score =
      (hasPhoto ? 1 : 0) +
      (hasName ? 1 : 0) +
      (hasUniqueRef ? 1 : 0) +
      (hasVariants ? 1 : 0);
    return { hasPhoto, hasName, hasUniqueRef, hasVariants, score };
  }, [images, name, isRefUnique, category]);

  const toggleFabric = (fab: FabricType) => {
    setFabrics((prev) =>
      prev.includes(fab) ? prev.filter((f) => f !== fab) : [...prev, fab]
    );
  };

  const toggleSize = (s: ProductSize) => {
    setSizes((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
    );
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    const maxBytes = 5 * 1024 * 1024;
    const remainingSlots = Math.max(0, 8 - images.length);
    const selectedFiles = Array.from(files).slice(0, remainingSlots);
    e.target.value = '';

    for (const file of selectedFiles) {
      if (!allowedTypes.has(file.type)) {
        onShowToast(
          `Format non autorisé (${file.name}) : JPG, PNG ou WebP uniquement`
        );
        continue;
      }
      if (file.size === 0 || file.size > maxBytes) {
        onShowToast(
          `Image trop volumineuse (${file.name}) : maximum 5 Mo (RG10)`
        );
        continue;
      }

      setUploadingCount((c) => c + 1);
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              resolve(reader.result);
            } else {
              reject(new Error('Lecture du fichier impossible'));
            }
          };
          reader.onerror = () =>
            reject(new Error('Lecture du fichier impossible'));
          reader.readAsDataURL(file);
        });

        const result = await onUploadImage(dataUrl);
        if (result.error || !result.url) {
          onShowToast(result.error || 'Échec du téléversement');
        } else {
          setImages((prev) => [...prev.slice(0, 7), result.url!]);
          onShowToast(
            result.storage === 'cloudinary'
              ? 'Photo optimisée sur Cloudinary'
              : 'Photo enregistrée en mode local'
          );
        }
      } catch {
        onShowToast(`Impossible de lire ${file.name}`);
      } finally {
        setUploadingCount((c) => Math.max(0, c - 1));
      }
    }
  };

  const buildProductObject = (targetPublish: PublishStatus): Product => {
    const parsedPrice = priceOnRequest
      ? null
      : Math.max(0, Number(priceFcfa) || 0) || null;
    const cleanedEmbroidery = embroidery.trim();
    return {
      id: editingProduct?.id || `prod-${Date.now()}`,
      ref: refCode.trim().toUpperCase() || generateUniqueRef(),
      name: name.trim() || 'Brouillon sans titre',
      category: category.trim(),
      gender,
      collection: collection.trim(),
      priceFcfa: parsedPrice,
      fabrics,
      embroidery: cleanedEmbroidery,
      fabricNote:
        fabrics.length > 0
          ? `${fabrics[0]}${cleanedEmbroidery ? ` · ${cleanedEmbroidery}` : ''}`
          : cleanedEmbroidery,
      description: description.trim(),
      cut: cut.trim(),
      finishes: finishes.trim(),
      care: care.trim(),
      sizes,
      colors,
      images,
      stockStatus,
      publishStatus: targetPublish,
      popularityScore: editingProduct?.popularityScore ?? 85,
      createdAt: editingProduct?.createdAt || new Date().toISOString(),
      missingHint: undefined,
    };
  };

  const handleSaveDraft = async () => {
    const draftProduct = buildProductObject('draft');
    if (!isEditing) {
      setPendingAddConfirm({ product: draftProduct, mode: 'draft' });
      return;
    }
    const ok = await onSaveProduct(draftProduct, false);
    if (ok) {
      onShowToast(`Brouillon ${draftProduct.ref} enregistré`);
      onCancel();
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rg01Criteria.score < 4) {
      onShowToast(
        'Complétez les 4 critères requis (photo, nom, réf unique, catégorie)'
      );
      return;
    }
    const published = buildProductObject(
      publishStatus === 'archived' ? 'archived' : 'published'
    );
    if (!isEditing) {
      setPendingAddConfirm({ product: published, mode: 'publish' });
      return;
    }
    const ok = await onSaveProduct(published, false);
    if (ok) {
      setPublishedSuccessProduct(published);
    }
  };

  const handleReset = () => {
    setName('');
    setRefCode('');
    setCategory('');
    setCollection('');
    setPriceFcfa('');
    setPriceOnRequest(false);
    setDescription('');
    setCut('');
    setFinishes('');
    setCare('');
    setFabrics([]);
    setEmbroidery('');
    setSizes([]);
    setColors([]);
    setImages([]);
    onShowToast('Formulaire réinitialisé');
  };

  const previewProduct = buildProductObject(publishStatus);
  const permalink = getProductPermalink(refCode.trim() || 'REFERENCE');

  return (
    <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 pt-4 pb-32">
      {/* Contextual Header & RG01 Progress */}
      <section className="flex flex-col gap-3 mb-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onCancel}
              aria-label="Retourner à la gestion du catalogue"
              className="w-11 h-11 flex items-center justify-center rounded-full bg-[#eae7eb] text-[#1b1b1e] hover:bg-[#e4e1e6] shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-display text-xl font-bold text-[#1b1b1e] truncate">
                  {isEditing ? `Modifier ${editingProduct?.ref}` : 'Nouvel Article'}
                </h1>
                <span className="text-xs font-semibold text-[#8d4b00]">
                  · {isEditing ? 'Édition' : 'Brouillon'}
                </span>
              </div>
              <p className="text-xs text-[#57423b]">
                Espace Création &amp; Atelier
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleReset}
            aria-label="Réinitialiser le formulaire"
            className="w-11 h-11 flex items-center justify-center rounded-full bg-[#f6f2f7] text-[#57423b] hover:text-[#ba1a1a]"
          >
            <RotateCcw className="w-5 h-5" />
          </button>
        </div>

        {/* RG01 Progress Bar */}
        <div className="p-3.5 rounded-2xl bg-white border border-[#eae7eb] flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#1b1b1e] flex items-center gap-1.5">
              <CheckCircle2
                className={`w-4 h-4 ${
                  rg01Criteria.score === 4 ? 'text-[#006d2f]' : 'text-[#8d4b00]'
                }`}
              />
              Exigences de publication (RG01)
            </span>
            <span
              className={`font-bold tabular-nums ${
                rg01Criteria.score === 4 ? 'text-[#006d2f]' : 'text-[#8d4b00]'
              }`}
            >
              {rg01Criteria.score} / 4 critères validés
            </span>
          </div>
          <div className="w-full bg-[#eae7eb] rounded-full h-1.5 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                rg01Criteria.score === 4 ? 'bg-[#006d2f]' : 'bg-[#9f3c16]'
              }`}
              style={{ width: `${(rg01Criteria.score / 4) * 100}%` }}
            />
          </div>
          <p className="text-[11px] text-[#57423b]">
            {rg01Criteria.score === 4
              ? 'Tous les critères requis sont validés. Modèle prêt à être publié.'
              : 'Requis : au moins 1 photo, un nom, une référence unique et une catégorie.'}
          </p>
        </div>
      </section>

      <form onSubmit={handlePublish} className="flex flex-col gap-6">
        {/* Section 1: Galerie Photographique */}
        <section className="p-4 sm:p-5 rounded-2xl bg-white border border-[#eae7eb] flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Camera className="w-5 h-5 text-[#9f3c16]" />
              <h2 className="font-display text-base font-bold text-[#1b1b1e]">
                Galerie Photographique
              </h2>
            </div>
            <span className="text-xs font-semibold text-[#9f3c16] tabular-nums">
              {images.length} / 8 photos
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#57423b]">
              Importez vos photos (JPG, PNG, WebP · max 5 Mo) ou ajoutez un lien
              d’image. Rapport portrait 4:5 recommandé.
            </p>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                cloudinaryConfigured
                  ? 'bg-[#006d2f]/10 text-[#006d2f]'
                  : 'bg-[#f6f2f7] text-[#57423b]'
              }`}
            >
              <Cloud className="w-3.5 h-3.5 shrink-0" />
              <span>
                {cloudinaryConfigured
                  ? 'Stockage Cloudinary actif'
                  : 'Mode local actif — ajoutez CLOUDINARY_* dans les Secrets'}
              </span>
            </span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={handleFileUpload}
            className="hidden"
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {images.map((imgUrl, idx) => (
              <div
                key={`${imgUrl}-${idx}`}
                className="relative aspect-[4/5] rounded-xl overflow-hidden bg-[#eae7eb] group"
              >
                <ProductImage
                  src={imgUrl}
                  alt={`Photo ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/25 flex flex-col justify-between p-2">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded bg-[#9f3c16] text-white text-[10px] font-bold uppercase">
                      {idx === 0 ? 'Couverture' : `Vue ${idx + 1}`}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setImages((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Supprimer cette photographie"
                      className="w-7 h-7 rounded-full bg-white/90 text-[#ba1a1a] flex items-center justify-center shadow"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {idx !== 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setImages((prev) => {
                          const next = [...prev];
                          const [picked] = next.splice(idx, 1);
                          return [picked, ...next];
                        });
                      }}
                      className="text-[10px] font-semibold text-white bg-black/50 rounded px-2 py-1 text-center"
                    >
                      Définir couverture
                    </button>
                  )}
                </div>
              </div>
            ))}

            {uploadingCount > 0 && (
              <div className="aspect-[4/5] rounded-xl bg-[#f6f2f7] border border-[#dec0b7] flex flex-col items-center justify-center gap-2 p-3 text-center">
                <Loader2 className="w-6 h-6 text-[#9f3c16] animate-spin" />
                <span className="text-xs font-semibold text-[#1b1b1e]">
                  Envoi en cours...
                </span>
                <span className="text-[11px] text-[#57423b]">
                  {cloudinaryConfigured ? 'Optimisation Cloudinary' : 'Validation RG10'}
                </span>
              </div>
            )}

            {images.length + uploadingCount < 8 && (
              <>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="aspect-[4/5] rounded-xl bg-[#f6f2f7] border border-dashed border-[#dec0b7] hover:bg-[#eae7eb] transition-colors flex flex-col items-center justify-center gap-1.5 p-3 text-center"
                >
                  <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-[#9f3c16] shadow-xs">
                    <Upload className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-semibold text-[#1b1b1e]">
                    Importer photo
                  </span>
                  <span className="text-[11px] text-[#57423b]">
                    JPG, PNG, WebP
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPresetModal(true)}
                  className="aspect-[4/5] rounded-xl bg-[#f6f2f7] border border-dashed border-[#dec0b7] hover:bg-[#eae7eb] transition-colors flex flex-col items-center justify-center gap-1.5 p-3 text-center"
                >
                  <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-[#57423b] shadow-xs">
                    <LinkIcon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-semibold text-[#1b1b1e]">
                    Lien image (URL)
                  </span>
                  <span className="text-[11px] text-[#57423b]">
                    Coller une adresse
                  </span>
                </button>
              </>
            )}
          </div>
        </section>

        {/* Section 2: Identité du Vêtement */}
        <section className="p-4 sm:p-5 rounded-2xl bg-white border border-[#eae7eb] flex flex-col gap-4">
          <h2 className="font-display text-base font-bold text-[#1b1b1e]">
            Identité du Vêtement
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="article-title"
                className="text-xs font-semibold text-[#1b1b1e]"
              >
                Nom du modèle <span className="text-[#9f3c16]">*</span>
              </label>
              <input
                id="article-title"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="ex: Robe Soirée Saphir Ciselée"
                className="h-12 px-3.5 bg-[#f6f2f7] border border-[#eae7eb] rounded-xl text-sm text-[#1b1b1e] focus:bg-white focus:outline-none focus:border-[#9f3c16]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="article-ref"
                  className="text-xs font-semibold text-[#1b1b1e]"
                >
                  Référence catalogue <span className="text-[#9f3c16]">*</span>
                </label>
                <span
                  className={`text-[11px] font-semibold ${
                    isRefUnique ? 'text-[#006d2f]' : 'text-[#ba1a1a]'
                  }`}
                >
                  {isRefUnique ? 'Référence unique' : 'Référence déjà utilisée'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="article-ref"
                  type="text"
                  required
                  value={refCode}
                  onChange={(e) => setRefCode(e.target.value.toUpperCase())}
                  className="flex-1 h-12 px-3.5 bg-[#f6f2f7] border border-[#eae7eb] rounded-xl font-mono text-sm font-bold uppercase text-[#1b1b1e] focus:bg-white focus:outline-none focus:border-[#9f3c16]"
                />
                <button
                  type="button"
                  onClick={() => setRefCode(generateUniqueRef())}
                  className="h-12 px-3.5 bg-[#ffdbcf] text-[#390c00] hover:bg-[#9f3c16] hover:text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Générer</span>
                </button>
              </div>
            </div>
          </div>

          {/* Price FCFA & Gender */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="article-price"
                  className="text-xs font-semibold text-[#1b1b1e]"
                >
                  Prix de vente (FCFA)
                </label>
                <label className="flex items-center gap-1.5 text-xs text-[#57423b] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={priceOnRequest}
                    onChange={(e) => setPriceOnRequest(e.target.checked)}
                    className="accent-[#9f3c16]"
                  />
                  <span>Prix sur demande</span>
                </label>
              </div>
              <input
                id="article-price"
                type="number"
                disabled={priceOnRequest}
                value={priceOnRequest ? '' : priceFcfa}
                onChange={(e) => setPriceFcfa(e.target.value)}
                placeholder={priceOnRequest ? 'Prix sur demande' : '28500'}
                className="h-12 px-3.5 bg-[#f6f2f7] border border-[#eae7eb] rounded-xl text-sm font-bold tabular-nums text-[#1b1b1e] disabled:opacity-50"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#1b1b1e]">
                Genre
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(['Femme', 'Homme', 'Mixte'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGender(g)}
                    className={`h-12 rounded-xl text-xs font-semibold transition-colors border ${
                      gender === g
                        ? 'bg-[#9f3c16] text-white border-[#9f3c16]'
                        : 'bg-[#f6f2f7] text-[#1b1b1e] border-[#eae7eb]'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Category */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-[#1b1b1e]">
              Catégorie principale <span className="text-[#9f3c16]">*</span>
            </span>
            {(() => {
              const allCats = Array.from(
                new Set(
                  [...catalogOptions.categories, category].filter(Boolean)
                )
              );
              return (
                <>
                  {allCats.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {allCats.map((cat) => {
                        const active = category === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setCategory(cat)}
                            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors border ${
                              active
                                ? 'bg-[#9f3c16] text-white border-[#9f3c16]'
                                : 'bg-[#f6f2f7] text-[#1b1b1e] border-[#eae7eb]'
                            }`}
                          >
                            {active && <Check className="w-3.5 h-3.5" />}
                            <span>{cat}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCategoryInput}
                      onChange={(e) => setNewCategoryInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const val = newCategoryInput.trim();
                          if (!val) return;
                          setCategory(val);
                          onRegisterOption('categories', val);
                          setNewCategoryInput('');
                        }
                      }}
                      placeholder="Ajouter une catégorie (ex: Robes, Boubous...)"
                      className="flex-1 h-10 px-3 rounded-xl bg-[#f6f2f7] border border-[#eae7eb] text-xs text-[#1b1b1e] focus:bg-white focus:outline-none focus:border-[#9f3c16]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const val = newCategoryInput.trim();
                        if (!val) return;
                        setCategory(val);
                        onRegisterOption('categories', val);
                        setNewCategoryInput('');
                      }}
                      className="h-10 px-3.5 rounded-xl bg-[#ffdbcf] text-[#390c00] hover:bg-[#9f3c16] hover:text-white text-xs font-semibold transition-colors shrink-0"
                    >
                      Ajouter
                    </button>
                  </div>
                </>
              );
            })()}
          </div>

          {/* Collection */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="article-collection"
              className="text-xs font-semibold text-[#1b1b1e]"
            >
              Collection ou Capsule
            </label>
            <input
              id="article-collection"
              type="text"
              value={collection}
              onChange={(e) => setCollection(e.target.value)}
              placeholder="ex: Collection Cérémonie, Pièce permanente..."
              className="h-12 px-3.5 bg-[#f6f2f7] border border-[#eae7eb] rounded-xl text-sm text-[#1b1b1e] focus:bg-white focus:outline-none focus:border-[#9f3c16]"
            />
          </div>

          {/* Description */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="article-description"
              className="text-xs font-semibold text-[#1b1b1e]"
            >
              Description &amp; Détails de confection
            </label>
            <textarea
              id="article-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Présentez la coupe, l'histoire du tissage, les finitions à la main..."
              className="p-3.5 bg-[#f6f2f7] border border-[#eae7eb] rounded-xl text-sm text-[#1b1b1e] resize-none focus:bg-white focus:outline-none focus:border-[#9f3c16]"
            />
          </div>

          {/* Technical attributes */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex flex-col gap-1 text-xs">
              <span className="font-semibold text-[#57423b]">Coupe</span>
              <input
                type="text"
                value={cut}
                onChange={(e) => setCut(e.target.value)}
                placeholder="ex: Évasée structurée"
                className="h-10 px-3 rounded-xl bg-[#f6f2f7] border border-[#eae7eb] text-xs text-[#1b1b1e]"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="font-semibold text-[#57423b]">Finitions</span>
              <input
                type="text"
                value={finishes}
                onChange={(e) => setFinishes(e.target.value)}
                placeholder="ex: Bordures faites main"
                className="h-10 px-3 rounded-xl bg-[#f6f2f7] border border-[#eae7eb] text-xs text-[#1b1b1e]"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="font-semibold text-[#57423b]">Entretien</span>
              <input
                type="text"
                value={care}
                onChange={(e) => setCare(e.target.value)}
                placeholder="ex: Nettoyage à sec doux"
                className="h-10 px-3 rounded-xl bg-[#f6f2f7] border border-[#eae7eb] text-xs text-[#1b1b1e]"
              />
            </label>
          </div>
        </section>

        {/* Section 3: Broderie & Finition (ex: Variantes, Matières & Tailles) */}
        <section className="p-4 sm:p-5 rounded-2xl bg-white border border-[#eae7eb] flex flex-col gap-5">
          <h2 className="font-display text-base font-bold text-[#1b1b1e]">
            Broderie &amp; Finition
          </h2>

          {/* [MASQUÉ] Matières & Tissus — décommenter ce bloc pour réactiver le champ
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-[#1b1b1e]">
              Matières &amp; Tissus <span className="text-[#9f3c16]">*</span>
            </span>
            {(() => {
              const allFabrics = Array.from(
                new Set([...catalogOptions.fabrics, ...fabrics].filter(Boolean))
              );
              return (
                <>
                  {allFabrics.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {allFabrics.map((fab) => {
                        const active = fabrics.includes(fab);
                        return (
                          <button
                            key={fab}
                            type="button"
                            onClick={() => toggleFabric(fab)}
                            className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors border ${
                              active
                                ? 'bg-[#ffdcc3] text-[#2f1500] border-[#8d4b00]/30'
                                : 'bg-[#f6f2f7] text-[#1b1b1e] border-[#eae7eb]'
                            }`}
                          >
                            {active && <Check className="w-3.5 h-3.5" />}
                            <span>{fab}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newFabricInput}
                      onChange={(e) => setNewFabricInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const val = newFabricInput.trim();
                          if (!val) return;
                          if (!fabrics.includes(val)) {
                            setFabrics((prev) => [...prev, val]);
                          }
                          onRegisterOption('fabrics', val);
                          setNewFabricInput('');
                        }
                      }}
                      placeholder="Ajouter une matière (ex: Soie, Bazin, Lin...)"
                      className="flex-1 h-10 px-3 rounded-xl bg-[#f6f2f7] border border-[#eae7eb] text-xs text-[#1b1b1e] focus:bg-white focus:outline-none focus:border-[#9f3c16]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const val = newFabricInput.trim();
                        if (!val) return;
                        if (!fabrics.includes(val)) {
                          setFabrics((prev) => [...prev, val]);
                        }
                        onRegisterOption('fabrics', val);
                        setNewFabricInput('');
                      }}
                      className="h-10 px-3.5 rounded-xl bg-[#ffdbcf] text-[#390c00] hover:bg-[#9f3c16] hover:text-white text-xs font-semibold transition-colors shrink-0"
                    >
                      Ajouter
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
          */}

          {/* Embroidery */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-[#1b1b1e]">
              Type de Broderie &amp; Finition
            </span>
            {(() => {
              const allEmbs = Array.from(
                new Set(
                  [...catalogOptions.embroideries, embroidery].filter(Boolean)
                )
              );
              return (
                <>
                  {allEmbs.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {allEmbs.map((emb) => {
                        const active = embroidery === emb;
                        return (
                          <button
                            key={emb}
                            type="button"
                            onClick={() =>
                              setEmbroidery(active ? '' : emb)
                            }
                            className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors border ${
                              active
                                ? 'bg-[#9f3c16] text-white border-[#9f3c16]'
                                : 'bg-[#f6f2f7] text-[#1b1b1e] border-[#eae7eb]'
                            }`}
                          >
                            {active && <Check className="w-3.5 h-3.5" />}
                            <span>{emb}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newEmbroideryInput}
                      onChange={(e) => setNewEmbroideryInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const val = newEmbroideryInput.trim();
                          if (!val) return;
                          setEmbroidery(val);
                          onRegisterOption('embroideries', val);
                          setNewEmbroideryInput('');
                        }
                      }}
                      placeholder="Ajouter un type de broderie ou finition..."
                      className="flex-1 h-10 px-3 rounded-xl bg-[#f6f2f7] border border-[#eae7eb] text-xs text-[#1b1b1e] focus:bg-white focus:outline-none focus:border-[#9f3c16]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const val = newEmbroideryInput.trim();
                        if (!val) return;
                        setEmbroidery(val);
                        onRegisterOption('embroideries', val);
                        setNewEmbroideryInput('');
                      }}
                      className="h-10 px-3.5 rounded-xl bg-[#ffdbcf] text-[#390c00] hover:bg-[#9f3c16] hover:text-white text-xs font-semibold transition-colors shrink-0"
                    >
                      Ajouter
                    </button>
                  </div>
                </>
              );
            })()}
          </div>

          {/* [MASQUÉ] Grille de tailles actives — décommenter ce bloc pour réactiver le champ
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#1b1b1e]">
                Grille de tailles actives <span className="text-[#9f3c16]">*</span>
              </span>
              <span className="text-xs text-[#57423b] tabular-nums">
                {sizes.length} sélectionnée{sizes.length > 1 ? 's' : ''}
              </span>
            </div>
            {(() => {
              const allSizes = Array.from(
                new Set([...catalogOptions.sizes, ...sizes].filter(Boolean))
              );
              return (
                <>
                  {allSizes.length > 0 && (
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {allSizes.map((s) => {
                        const active = sizes.includes(s);
                        return (
                          <button
                            key={s}
                            type="button"
                            onClick={() => toggleSize(s)}
                            className={`h-11 rounded-xl font-display text-sm font-bold transition-colors border ${
                              active
                                ? 'bg-[#9f3c16] text-white border-[#9f3c16]'
                                : 'bg-[#f6f2f7] text-[#1b1b1e] border-[#eae7eb]'
                            }`}
                          >
                            {s}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newSizeInput}
                      onChange={(e) => setNewSizeInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const val = newSizeInput.trim();
                          if (!val) return;
                          if (!sizes.includes(val)) {
                            setSizes((prev) => [...prev, val]);
                          }
                          onRegisterOption('sizes', val);
                          setNewSizeInput('');
                        }
                      }}
                      placeholder="Ajouter une taille (ex: S, M, L, 40, Unique...)"
                      className="flex-1 h-10 px-3 rounded-xl bg-[#f6f2f7] border border-[#eae7eb] text-xs text-[#1b1b1e] focus:bg-white focus:outline-none focus:border-[#9f3c16]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const val = newSizeInput.trim();
                        if (!val) return;
                        if (!sizes.includes(val)) {
                          setSizes((prev) => [...prev, val]);
                        }
                        onRegisterOption('sizes', val);
                        setNewSizeInput('');
                      }}
                      className="h-10 px-3.5 rounded-xl bg-[#ffdbcf] text-[#390c00] hover:bg-[#9f3c16] hover:text-white text-xs font-semibold transition-colors shrink-0"
                    >
                      Ajouter
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
          */}

          {/* [MASQUÉ] Couleurs du modèle — décommenter ce bloc pour réactiver le champ
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-[#1b1b1e]">
              Couleurs du modèle
            </span>
            <div className="flex flex-col gap-2">
              {colors.map((c, idx) => (
                <div
                  key={`${c.name}-${idx}`}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-[#f6f2f7]"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-6 h-6 rounded-full border border-black/10"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span className="text-xs font-semibold text-[#1b1b1e]">
                      {c.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {idx === 0 && (
                      <span className="text-[11px] font-medium text-[#57423b]">
                        Principal
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setColors((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Retirer ${c.name}`}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[#57423b] hover:text-[#ba1a1a]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}

              {showColorPicker ? (
                <div className="p-3 rounded-xl bg-[#f6f2f7] border border-[#dec0b7] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="color"
                    value={newColorHex}
                    onChange={(e) => setNewColorHex(e.target.value)}
                    className="w-12 h-10 rounded cursor-pointer border-0 bg-transparent"
                  />
                  <input
                    type="text"
                    value={newColorName}
                    onChange={(e) => setNewColorName(e.target.value)}
                    placeholder="Nom du coloris (ex: Bleu Majorelle)"
                    className="flex-1 h-10 px-3 rounded-lg bg-white border border-[#eae7eb] text-xs"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (newColorName.trim()) {
                          setColors((prev) => [
                            ...prev,
                            { name: newColorName.trim(), hex: newColorHex },
                          ]);
                          setNewColorName('');
                          setShowColorPicker(false);
                        }
                      }}
                      className="px-3 h-10 rounded-lg bg-[#9f3c16] text-white text-xs font-semibold"
                    >
                      Ajouter
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowColorPicker(false)}
                      className="px-3 h-10 rounded-lg bg-white text-[#57423b] text-xs"
                    >
                      Annuler
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowColorPicker(true)}
                  className="h-11 w-full rounded-xl bg-[#eae7eb] text-[#1b1b1e] text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[#e4e1e6] transition-colors"
                >
                  <Palette className="w-4 h-4" />
                  <span>
                    {colors.length > 0
                      ? 'Associer un autre coloris'
                      : 'Ajouter un coloris'}
                  </span>
                </button>
              )}
            </div>
          </div>
          */}
        </section>

        {/* [MASQUÉ] Section 4: Disponibilité & Flux Client — décommenter ce bloc pour réactiver la section
        <section className="p-4 sm:p-5 rounded-2xl bg-white border border-[#eae7eb] flex flex-col gap-4">
          <h2 className="font-display text-base font-bold text-[#1b1b1e]">
            Disponibilité &amp; Flux Client
          </h2>

          <div className="flex flex-col gap-2">
            {[
              {
                stock: 'available' as StockStatus,
                pub: 'published' as PublishStatus,
                title: 'Disponible en boutique',
                desc: "Prêt à l'essayage et livraison immédiate",
              },
              {
                stock: 'low_stock' as StockStatus,
                pub: 'published' as PublishStatus,
                title: 'Dernières pièces',
                desc: 'Quantité limitée — affiché avec alerte de rareté',
              },
              {
                stock: 'out_of_stock' as StockStatus,
                pub: 'published' as PublishStatus,
                title: 'Épuisé (Victime de son succès)',
                desc: 'Affiché avec option de demande de réassort WhatsApp',
              },
              {
                stock: 'available' as StockStatus,
                pub: 'archived' as PublishStatus,
                title: 'Archivé / Invisible',
                desc: 'Masqué temporairement aux visiteurs publics',
              },
            ].map((opt) => {
              const selected =
                opt.pub === 'archived'
                  ? publishStatus === 'archived'
                  : publishStatus !== 'archived' && stockStatus === opt.stock;
              return (
                <button
                  key={opt.title}
                  type="button"
                  onClick={() => {
                    setStockStatus(opt.stock);
                    setPublishStatus(opt.pub);
                  }}
                  className={`flex items-center justify-between p-3.5 rounded-xl text-left transition-colors border ${
                    selected
                      ? 'bg-[#006d2f]/8 border-[#006d2f]/40'
                      : 'bg-[#f6f2f7] border-transparent hover:bg-[#eae7eb]'
                  }`}
                >
                  <div>
                    <div className="text-xs font-bold text-[#1b1b1e]">
                      {opt.title}
                    </div>
                    <div className="text-[11px] text-[#57423b] mt-0.5">
                      {opt.desc}
                    </div>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                      selected
                        ? 'border-[#006d2f] bg-[#006d2f] text-white'
                        : 'border-[#8a726a]'
                    }`}
                  >
                    {selected && <Check className="w-3 h-3" />}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="p-3.5 rounded-xl bg-[#25D366]/10 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-[#006d2f]" />
              <span className="text-xs font-bold text-[#1b1b1e]">
                Liaison directe WhatsApp générée automatiquement
              </span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-white text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <LinkIcon className="w-3.5 h-3.5 text-[#57423b] shrink-0" />
                <span className="font-mono text-[#1b1b1e] truncate">
                  {permalink}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(permalink);
                  onShowToast('Lien direct copié');
                }}
                className="text-[#9f3c16] font-bold flex items-center gap-1 shrink-0 ml-2"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copier</span>
              </button>
            </div>
          </div>
        </section>
        */}

        {/* Sticky Bottom Validation Action Bar */}
        <aside className="fixed bottom-16 md:bottom-0 inset-x-0 z-30 bg-[#fbf8fc]/95 backdrop-blur-xl border-t border-[#dec0b7]/40 px-4 py-3">
          <div className="max-w-4xl mx-auto flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowPreviewModal(true)}
              aria-label="Aperçu avant publication"
              className="min-w-[48px] h-12 px-3 rounded-xl bg-[#e4e1e6] text-[#1b1b1e] flex items-center justify-center gap-1.5 text-xs font-semibold hover:bg-[#dec0b7]/50"
            >
              <Eye className="w-4 h-4" />
              <span className="hidden sm:inline">Aperçu</span>
            </button>

            <button
              type="button"
              disabled={uploadingCount > 0}
              onClick={handleSaveDraft}
              className="flex-1 h-12 px-4 rounded-xl bg-[#eae7eb] text-[#1b1b1e] text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-[#e4e1e6] disabled:opacity-50"
            >
              <FileEdit className="w-4 h-4" />
              <span>Enregistrer brouillon</span>
            </button>

            <button
              type="submit"
              disabled={uploadingCount > 0}
              className="flex-[1.3] h-12 px-4 rounded-xl bg-[#9f3c16] hover:bg-[#bf542c] text-white font-display text-sm font-bold flex items-center justify-center gap-1.5 shadow-md transition-colors disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>
                {uploadingCount > 0
                  ? 'Envoi photo...'
                  : isEditing
                  ? 'Enregistrer & Publier'
                  : 'Publier'}
              </span>
            </button>
          </div>
        </aside>
      </form>

      {/* External Image URL Modal */}
      {showPresetModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1b1b1e]/50 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowPresetModal(false)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl p-5 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#1b1b1e]">
                Ajouter une image par URL
              </h3>
              <button
                type="button"
                onClick={() => setShowPresetModal(false)}
                aria-label="Fermer"
                className="w-9 h-9 rounded-full bg-[#f0edf1] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="url"
                value={customUrlInput}
                onChange={(e) => setCustomUrlInput(e.target.value)}
                placeholder="https://... Coller un lien d'image"
                className="flex-1 h-10 px-3 rounded-xl bg-[#f6f2f7] border border-[#eae7eb] text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  const trimmed = customUrlInput.trim();
                  if (!trimmed) return;
                  if (
                    !trimmed.startsWith('https://') &&
                    !trimmed.startsWith('http://')
                  ) {
                    onShowToast('Veuillez saisir une URL http:// ou https:// valide');
                    return;
                  }
                  setImages((prev) => [...prev.slice(0, 7), trimmed]);
                  setCustomUrlInput('');
                  setShowPresetModal(false);
                }}
                className="px-4 h-10 rounded-xl bg-[#9f3c16] text-white text-xs font-bold"
              >
                Ajouter
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Preview Modal */}
      {showPreviewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1b1b1e]/50 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowPreviewModal(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aspect-[4/5] w-full bg-[#eae7eb] relative">
              <ProductImage
                src={previewProduct.images[0]}
                alt={previewProduct.name}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                aria-label="Fermer l'aperçu"
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 flex items-center justify-center text-[#1b1b1e]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs text-[#57423b]">
                <span className="font-mono font-bold">{previewProduct.ref}</span>
                <span>{previewProduct.category}</span>
              </div>
              <h3 className="font-display text-lg font-bold text-[#1b1b1e]">
                {previewProduct.name}
              </h3>
              <p className="font-display text-base font-bold text-[#9f3c16] tabular-nums">
                {formatFcfa(previewProduct.priceFcfa)}
              </p>
              <p className="text-xs text-[#57423b] mt-1 line-clamp-2">
                {previewProduct.description}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Publish Success Modal */}
      {publishedSuccessProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1b1b1e]/50 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-5 flex flex-col gap-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-[#5dfd8a]/30 text-[#006d2f] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#1b1b1e]">
                    {isEditing
                      ? 'Modèle mis à jour avec succès !'
                      : 'Modèle ajouté avec succès !'}
                  </h3>
                  <p className="text-xs text-[#57423b] mt-0.5">
                    <span className="font-mono font-semibold text-[#9f3c16]">
                      Réf. {publishedSuccessProduct.ref}
                    </span>{' '}
                    · {publishedSuccessProduct.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCancel}
                aria-label="Fermer"
                className="w-8 h-8 rounded-full bg-[#eae7eb] flex items-center justify-center text-[#57423b]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#f6f2f7] flex flex-col gap-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[#1b1b1e] truncate">
                  {getProductPermalink(publishedSuccessProduct.ref)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(
                      getProductPermalink(publishedSuccessProduct.ref)
                    );
                    onShowToast('Lien copié');
                  }}
                  className="text-[#9f3c16] font-bold shrink-0 ml-2"
                >
                  Copier
                </button>
              </div>
              <div className="h-[1px] bg-[#eae7eb]" />
              <div className="flex justify-between">
                <span className="text-[#57423b]">Prix affiché</span>
                <span className="font-bold text-[#1b1b1e] tabular-nums">
                  {formatFcfa(publishedSuccessProduct.priceFcfa)}
                </span>
              </div>
              {/* [MASQUÉ] Tissu & Matière — décommenter si Matières & Tissus est réactivé
              <div className="flex justify-between">
                <span className="text-[#57423b]">Tissu &amp; Matière</span>
                <span className="font-semibold text-[#1b1b1e]">
                  {publishedSuccessProduct.fabrics.join(' · ')}
                </span>
              </div>
              */}
              <div className="flex justify-between">
                <span className="text-[#57423b]">Visuels synchronisés</span>
                <span className="font-semibold text-[#1b1b1e] tabular-nums">
                  {publishedSuccessProduct.images.length} photo
                  {publishedSuccessProduct.images.length > 1 ? 's' : ''}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  const p = publishedSuccessProduct;
                  setPublishedSuccessProduct(null);
                  onViewPublicProduct(p);
                }}
                className="min-h-[46px] w-full rounded-xl bg-[#9f3c16] text-white font-display text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#bf542c]"
              >
                <Eye className="w-4 h-4" />
                <span>Voir la fiche en direct</span>
              </button>

              <a
                href={buildWhatsAppUrl(
                  settings.whatsappNumber,
                  buildWhatsAppOrderMessage(
                    publishedSuccessProduct,
                    publishedSuccessProduct.colors[0]?.name,
                    publishedSuccessProduct.sizes[0]
                  )
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] w-full rounded-xl bg-[#25D366] text-white font-display text-xs font-bold flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Tester la commande WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={onCancel}
                className="min-h-[40px] w-full text-xs font-semibold text-[#57423b] hover:text-[#1b1b1e]"
              >
                Retour à la gestion du catalogue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Model Confirmation Modal (OK / Annuler) */}
      {pendingAddConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1b1b1e]/50 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            if (!isConfirmingAdd) setPendingAddConfirm(null);
          }}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-5 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-full bg-[#ffdbcf] text-[#9f3c16] flex items-center justify-center shrink-0">
                <Save className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-base font-bold text-[#1b1b1e]">
                  Voulez-vous ajouter ce modèle ?
                </h3>
                <p className="text-xs text-[#57423b] mt-1 leading-relaxed">
                  Confirmez l&apos;ajout du modèle{' '}
                  <strong className="text-[#1b1b1e]">
                    « {pendingAddConfirm.product.name} »
                  </strong>{' '}
                  (<span className="font-mono">{pendingAddConfirm.product.ref}</span>){' '}
                  {pendingAddConfirm.mode === 'draft'
                    ? 'en brouillon'
                    : 'au catalogue'}
                  .
                </p>
              </div>
            </div>

            {pendingAddConfirm.product.images[0] && (
              <div className="flex items-center gap-3 p-3 rounded-xl bg-[#f6f2f7] border border-[#eae7eb]">
                <div className="w-12 h-14 rounded-lg overflow-hidden bg-[#eae7eb] shrink-0">
                  <ProductImage
                    src={pendingAddConfirm.product.images[0]}
                    alt={pendingAddConfirm.product.name}
                    fallbackTitle={pendingAddConfirm.product.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-xs font-bold text-[#1b1b1e] truncate">
                    {pendingAddConfirm.product.name}
                  </p>
                  <p className="text-[11px] text-[#57423b] truncate">
                    {pendingAddConfirm.product.ref} ·{' '}
                    {formatFcfa(pendingAddConfirm.product.priceFcfa)}
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={isConfirmingAdd}
                onClick={() => setPendingAddConfirm(null)}
                className="min-h-[42px] px-4 rounded-xl bg-[#eae7eb] hover:bg-[#e4e1e6] text-[#1b1b1e] text-xs font-semibold disabled:opacity-50"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={isConfirmingAdd}
                onClick={async () => {
                  const { product, mode } = pendingAddConfirm;
                  setIsConfirmingAdd(true);
                  try {
                    const ok = await onSaveProduct(product, true);
                    if (ok) {
                      setPendingAddConfirm(null);
                      if (mode === 'draft') {
                        onCancel();
                      } else {
                        setPublishedSuccessProduct(product);
                      }
                    }
                  } finally {
                    setIsConfirmingAdd(false);
                  }
                }}
                className="min-h-[42px] px-5 rounded-xl bg-[#9f3c16] hover:bg-[#bf542c] text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                <span>{isConfirmingAdd ? 'Ajout...' : 'OK'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
