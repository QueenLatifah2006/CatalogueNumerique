import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { CheckCircle2 } from 'lucide-react';
import {
  ADMIN_EMAIL,
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  AppView,
  AuditEntry,
  BoutiqueSettings,
  Product,
} from './types/catalog';
import { AppHeader } from './components/AppHeader';
import { BottomNav } from './components/BottomNav';
import { AdvancedFilters, FilterDrawer } from './components/FilterDrawer';
import { CatalogView } from './components/CatalogView';
import { FavoritesView } from './components/FavoritesView';
import { ProductDetailView } from './components/ProductDetailView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AdminArticleFormView } from './components/AdminArticleFormView';
import { AtelierAuthGate } from './components/AtelierAuthGate';

const FAVORITES_STORAGE_KEY = 'maisonk_favorites_v1';

const DEFAULT_SETTINGS: BoutiqueSettings = {
  boutiqueName: 'La Maison de la Broderie',
  city: '',
  countryCode: '',
  whatsappNumber: '',
  whatsappDisplay: '',
  currency: 'FCFA (XAF)',
  adminName: 'Atelier',
  adminInitials: 'MK',
  categories: [],
  fabrics: [],
  embroideries: [],
  sizes: [],
};

function loadFavorites(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function isAtelierRoute(): boolean {
  const path = window.location.pathname.replace(/\/+$/, '');
  const hash = window.location.hash;
  return path === '/atelier' || hash === '#/atelier';
}

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    return value;
  }
  return new Date().toISOString();
}

function normalizeRef(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function sanitizeTagList(input: unknown, maxCount = 60, maxLen = 60): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const rawItem of input) {
    if (typeof rawItem !== 'string') continue;
    const cleaned = rawItem.trim().slice(0, maxLen);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= maxCount) break;
  }
  return out;
}

function mapProductDoc(docId: string, data: Record<string, unknown>): Product {
  return {
    id: typeof data.id === 'string' && data.id ? data.id : docId,
    ref: typeof data.ref === 'string' ? data.ref : '',
    name: typeof data.name === 'string' ? data.name : '',
    category: typeof data.category === 'string' ? data.category : '',
    gender:
      data.gender === 'Femme' ||
      data.gender === 'Homme' ||
      data.gender === 'Mixte'
        ? data.gender
        : 'Femme',
    collection: typeof data.collection === 'string' ? data.collection : '',
    priceFcfa:
      typeof data.priceFcfa === 'number' && Number.isFinite(data.priceFcfa)
        ? data.priceFcfa
        : null,
    fabrics: Array.isArray(data.fabrics)
      ? data.fabrics.filter((x): x is string => typeof x === 'string')
      : [],
    embroidery: typeof data.embroidery === 'string' ? data.embroidery : '',
    fabricNote: typeof data.fabricNote === 'string' ? data.fabricNote : '',
    description: typeof data.description === 'string' ? data.description : '',
    cut: typeof data.cut === 'string' ? data.cut : '',
    finishes: typeof data.finishes === 'string' ? data.finishes : '',
    care: typeof data.care === 'string' ? data.care : '',
    sizes: Array.isArray(data.sizes)
      ? data.sizes.filter((x): x is string => typeof x === 'string')
      : [],
    colors: Array.isArray(data.colors)
      ? data.colors.filter(
          (c): c is { name: string; hex: string } =>
            Boolean(c) &&
            typeof c === 'object' &&
            typeof (c as { name?: unknown }).name === 'string' &&
            typeof (c as { hex?: unknown }).hex === 'string'
        )
      : [],
    images: Array.isArray(data.images)
      ? data.images.filter((x): x is string => typeof x === 'string')
      : [],
    stockStatus:
      data.stockStatus === 'available' ||
      data.stockStatus === 'low_stock' ||
      data.stockStatus === 'out_of_stock'
        ? data.stockStatus
        : 'available',
    publishStatus:
      data.publishStatus === 'published' ||
      data.publishStatus === 'draft' ||
      data.publishStatus === 'archived'
        ? data.publishStatus
        : 'draft',
    isFavoritePick:
      typeof data.isFavoritePick === 'boolean' ? data.isFavoritePick : undefined,
    popularityScore:
      typeof data.popularityScore === 'number' ? data.popularityScore : 85,
    createdAt: timestampToIso(data.createdAt),
    archivedAt:
      typeof data.archivedAt === 'string' ? data.archivedAt : undefined,
    missingHint:
      typeof data.missingHint === 'string' ? data.missingHint : undefined,
  };
}

export default function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [favorites, setFavorites] = useState<string[]>(loadFavorites);
  const [settings, setSettings] = useState<BoutiqueSettings>(DEFAULT_SETTINGS);
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([]);

  const [hasPublicSettingsDoc, setHasPublicSettingsDoc] = useState(false);
  const [hasAtelierSettingsDoc, setHasAtelierSettingsDoc] = useState(false);

  const [activeView, setActiveView] = useState<AppView>(() =>
    isAtelierRoute() ? 'admin' : 'catalogue'
  );
  const [previousView, setPreviousView] = useState<AppView>('catalogue');
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [advancedFilters, setAdvancedFilters] = useState<AdvancedFilters>({
    stockOnly: 'all',
    size: 'all',
    collection: 'all',
  });

  // Firebase Auth state
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudinaryConfigured, setCloudinaryConfigured] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [adminConfirmation, setAdminConfirmation] = useState<{
    type: 'added' | 'deleted';
    title: string;
    detail: string;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const adminAuthenticated = Boolean(
    firebaseUser &&
      firebaseUser.email?.toLowerCase() === ADMIN_EMAIL &&
      firebaseUser.emailVerified
  );
  const isInAtelier = activeView === 'admin' || activeView === 'admin-form';

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2400);
  }, []);

  useEffect(() => {
    if (!adminConfirmation || activeView !== 'admin') return;
    const timer = window.setTimeout(() => {
      setAdminConfirmation(null);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [adminConfirmation, activeView]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Listen to browser history popstate (/ vs /atelier)
  useEffect(() => {
    const onPopState = () => {
      if (isAtelierRoute()) {
        setActiveView('admin');
      } else {
        setActiveView('catalogue');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Subscribe to public boutique settings (/settings/public)
  useEffect(() => {
    const publicSettingsRef = doc(db, 'settings', 'public');
    const unsubscribe = onSnapshot(
      publicSettingsRef,
      (snapshot) => {
        setHasPublicSettingsDoc(snapshot.exists());
        if (!snapshot.exists()) return;
        const data = snapshot.data();
        setSettings((prev) => ({
          ...prev,
          boutiqueName:
            typeof data.boutiqueName === 'string' && data.boutiqueName
              ? data.boutiqueName
              : prev.boutiqueName,
          city: typeof data.city === 'string' ? data.city : prev.city,
          countryCode:
            typeof data.countryCode === 'string'
              ? data.countryCode
              : prev.countryCode,
          whatsappNumber:
            typeof data.whatsappNumber === 'string'
              ? data.whatsappNumber
              : prev.whatsappNumber,
          whatsappDisplay:
            typeof data.whatsappDisplay === 'string'
              ? data.whatsappDisplay
              : prev.whatsappDisplay,
          currency:
            typeof data.currency === 'string' && data.currency
              ? data.currency
              : prev.currency,
        }));
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'settings/public');
      }
    );
    return () => unsubscribe();
  }, []);

  // Subscribe to Firestore products: full collection inside authenticated atelier, published-only on public storefront
  useEffect(() => {
    const productsQuery =
      isInAtelier && adminAuthenticated
        ? query(collection(db, 'products'))
        : query(
            collection(db, 'products'),
            where('publishStatus', '==', 'published')
          );

    const unsubscribe = onSnapshot(
      productsQuery,
      (snapshot) => {
        const items = snapshot.docs.map((d) =>
          mapProductDoc(d.id, d.data() as Record<string, unknown>)
        );
        items.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setProducts(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'products');
      }
    );
    return () => unsubscribe();
  }, [isInAtelier, adminAuthenticated]);

  // Subscribe to private atelier settings & audit logs only when authenticated in /atelier
  useEffect(() => {
    if (!isInAtelier || !adminAuthenticated) {
      return;
    }

    const atelierSettingsRef = doc(db, 'settings', 'atelier');
    const unsubAtelier = onSnapshot(
      atelierSettingsRef,
      (snapshot) => {
        setHasAtelierSettingsDoc(snapshot.exists());
        if (!snapshot.exists()) return;
        const data = snapshot.data();
        setSettings((prev) => ({
          ...prev,
          adminName:
            typeof data.adminName === 'string' && data.adminName
              ? data.adminName
              : prev.adminName,
          adminInitials:
            typeof data.adminInitials === 'string' && data.adminInitials
              ? data.adminInitials
              : prev.adminInitials,
          categories: Array.isArray(data.categories)
            ? data.categories.filter((x): x is string => typeof x === 'string')
            : [],
          fabrics: Array.isArray(data.fabrics)
            ? data.fabrics.filter((x): x is string => typeof x === 'string')
            : [],
          embroideries: Array.isArray(data.embroideries)
            ? data.embroideries.filter((x): x is string => typeof x === 'string')
            : [],
          sizes: Array.isArray(data.sizes)
            ? data.sizes.filter((x): x is string => typeof x === 'string')
            : [],
        }));
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'settings/atelier');
      }
    );

    const auditQuery = query(
      collection(db, 'auditLogs'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsubAudit = onSnapshot(
      auditQuery,
      (snapshot) => {
        const entries: AuditEntry[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: typeof data.id === 'string' ? data.id : d.id,
            action: typeof data.action === 'string' ? data.action : '',
            ref: typeof data.ref === 'string' ? data.ref : '',
            actor: typeof data.actor === 'string' ? data.actor : 'Atelier',
            timestamp:
              typeof data.timestamp === 'string' ? data.timestamp : '',
            detail: typeof data.detail === 'string' ? data.detail : '',
          };
        });
        setAuditLog(entries);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'auditLogs');
      }
    );

    return () => {
      unsubAtelier();
      unsubAudit();
    };
  }, [isInAtelier, adminAuthenticated]);

  // Check Cloudinary status when admin is authenticated inside /atelier
  useEffect(() => {
    if (!isInAtelier || !adminAuthenticated || !firebaseUser) return;
    let active = true;
    (async () => {
      try {
        let token = await firebaseUser.getIdToken();
        let res = await fetch('/api/atelier/upload-status', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) {
          token = await firebaseUser.getIdToken(true);
          res = await fetch('/api/atelier/upload-status', {
            headers: { Authorization: `Bearer ${token}` },
          });
        }
        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as {
            error?: string;
            code?: string;
          };
          console.error(
            'Upload status failed:',
            res.status,
            errBody.error || JSON.stringify(errBody)
          );
          return;
        }
        const data = (await res.json()) as { cloudinaryConfigured?: boolean };
        if (active) {
          setCloudinaryConfigured(Boolean(data.cloudinaryConfigured));
        }
      } catch {
        // Ignore transient check errors
      }
    })();
    return () => {
      active = false;
    };
  }, [isInAtelier, adminAuthenticated, firebaseUser]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      // Ignore quota errors
    }
  }, [favorites]);

  const navigateTo = (view: AppView) => {
    setPreviousView(activeView);
    setActiveView(view);
    if (view === 'admin' || view === 'admin-form') {
      if (!isAtelierRoute()) {
        window.history.pushState({}, '', '/atelier');
      }
    } else if (isAtelierRoute()) {
      window.history.pushState({}, '', '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectProduct = (product: Product) => {
    setSelectedProductId(product.id);
    setPreviousView(activeView);
    setActiveView('detail');
    if (isAtelierRoute()) {
      window.history.pushState({}, '', '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleFavorite = (productId: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(productId);
      showToast(exists ? 'Retiré de vos favoris' : 'Ajouté à vos favoris');
      return exists
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];
    });
  };

  const handleFocusSearch = () => {
    if (activeView !== 'catalogue') {
      navigateTo('catalogue');
    }
    setTimeout(() => {
      searchInputRef.current?.focus();
      searchInputRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 80);
  };

  const collections = useMemo(() => {
    const set = new Set<string>();
    products
      .filter((p) => p.publishStatus === 'published')
      .forEach((p) => {
        if (p.collection) set.add(p.collection);
      });
    return Array.from(set);
  }, [products]);

  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    products
      .filter((p) => p.publishStatus === 'published')
      .forEach((p) => {
        (p.sizes || []).forEach((s) => {
          if (s) set.add(s);
        });
      });
    return Array.from(set);
  }, [products]);

  const adminCatalogOptions = useMemo(() => {
    const mergeUnique = (base: string[] | undefined, extra: string[]) => {
      const seen = new Set<string>();
      const out: string[] = [];
      for (const item of [...(base || []), ...extra]) {
        const cleaned = item.trim();
        if (!cleaned) continue;
        const key = cleaned.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(cleaned);
      }
      return out;
    };
    return {
      categories: mergeUnique(
        settings.categories,
        products.map((p) => p.category)
      ),
      fabrics: mergeUnique(
        settings.fabrics,
        products.flatMap((p) => p.fabrics || [])
      ),
      embroideries: mergeUnique(
        settings.embroideries,
        products.map((p) => p.embroidery)
      ),
      sizes: mergeUnique(
        settings.sizes,
        products.flatMap((p) => p.sizes || [])
      ),
    };
  }, [settings, products]);

  const drawerResultCount = useMemo(() => {
    return products.filter((p) => {
      if (p.publishStatus !== 'published') return false;
      if (
        advancedFilters.stockOnly !== 'all' &&
        p.stockStatus !== advancedFilters.stockOnly
      )
        return false;
      if (
        advancedFilters.size !== 'all' &&
        !p.sizes.includes(advancedFilters.size)
      )
        return false;
      if (
        advancedFilters.collection !== 'all' &&
        p.collection !== advancedFilters.collection
      )
        return false;
      return true;
    }).length;
  }, [products, advancedFilters]);

  const activeFilterCount =
    (advancedFilters.stockOnly !== 'all' ? 1 : 0) +
    (advancedFilters.size !== 'all' ? 1 : 0) +
    (advancedFilters.collection !== 'all' ? 1 : 0);

  const selectedProduct =
    products.find((p) => p.id === selectedProductId) || products[0] || null;

  const validFavoritesCount = useMemo(
    () =>
      favorites.filter((id) =>
        products.some((p) => p.id === id && p.publishStatus === 'published')
      ).length,
    [favorites, products]
  );

  // Append immutable audit entry in Firestore
  const appendAuditEntry = useCallback(
    async (action: string, ref: string, detail: string) => {
      if (!firebaseUser) return;
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const id = `aud-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
      const entryPath = `auditLogs/${id}`;
      try {
        await setDoc(doc(db, 'auditLogs', id), {
          id,
          action: action.trim().slice(0, 60) || 'Action',
          ref: ref.trim().slice(0, 40) || 'ATELIER',
          actor: (settings.adminName || 'Atelier').trim().slice(0, 60),
          timestamp: `${hh}h${mm}`,
          detail: detail.trim().slice(0, 200) || action,
          ownerUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, entryPath);
      }
    },
    [firebaseUser, settings.adminName]
  );

  const handleAdminLogout = async () => {
    await signOut(auth);
    showToast('Session atelier verrouillée');
    navigateTo('catalogue');
  };

  const handleSaveProduct = async (
    saved: Product,
    isNew: boolean
  ): Promise<boolean> => {
    if (!firebaseUser || !adminAuthenticated) {
      showToast('Session administrateur requise');
      return false;
    }

    const cleanedRef = normalizeRef(saved.ref);
    if (!cleanedRef) {
      showToast('Référence catalogue invalide');
      return false;
    }

    const duplicate = products.some(
      (p) =>
        p.id !== saved.id && p.ref.toUpperCase() === cleanedRef.toUpperCase()
    );
    if (duplicate) {
      showToast(
        `RG02 : la référence ${cleanedRef} existe déjà dans le catalogue`
      );
      return false;
    }

    const cleanImages = (saved.images || [])
      .filter(
        (url) =>
          typeof url === 'string' &&
          /^https?:\/\/.+/.test(url.trim()) &&
          url.trim().length <= 2048
      )
      .map((url) => url.trim())
      .slice(0, 8);

    const cleanCategory = saved.category.trim().slice(0, 80);
    const cleanName = saved.name.trim().slice(0, 140);

    if (saved.publishStatus === 'published') {
      if (cleanImages.length === 0) {
        showToast(
          'RG01 : la publication requiert au moins une photographie valide'
        );
        return false;
      }
      if (!cleanCategory || cleanName.length < 2) {
        showToast('RG01 : nom et catégorie requis pour publier');
        return false;
      }
    }

    const productId = saved.id.replace(/[^a-zA-Z0-9_-]/g, '') || `prod-${Date.now()}`;
    const cleanColors = (saved.colors || [])
      .filter(
        (c) =>
          c &&
          typeof c.name === 'string' &&
          c.name.trim().length > 0 &&
          /^#[0-9a-fA-F]{6}$/.test(c.hex)
      )
      .map((c) => ({ name: c.name.trim().slice(0, 40), hex: c.hex }))
      .slice(0, 10);

    const basePayload = {
      ref: cleanedRef,
      name: cleanName || 'Brouillon sans titre',
      category: cleanCategory,
      gender: saved.gender,
      collection: saved.collection.trim().slice(0, 120),
      priceFcfa:
        typeof saved.priceFcfa === 'number' &&
        Number.isFinite(saved.priceFcfa) &&
        saved.priceFcfa >= 0
          ? Math.min(100000000, Math.round(saved.priceFcfa))
          : null,
      fabrics: sanitizeTagList(saved.fabrics, 12, 60),
      embroidery: saved.embroidery.trim().slice(0, 80),
      fabricNote: saved.fabricNote.trim().slice(0, 140),
      description: saved.description.trim().slice(0, 2000),
      cut: saved.cut.trim().slice(0, 120),
      finishes: saved.finishes.trim().slice(0, 120),
      care: saved.care.trim().slice(0, 120),
      sizes: sanitizeTagList(saved.sizes, 15, 30),
      colors: cleanColors,
      images: cleanImages,
      stockStatus: saved.stockStatus,
      publishStatus: saved.publishStatus,
      popularityScore: Math.max(
        0,
        Math.min(1000, Math.round(saved.popularityScore ?? 85))
      ),
    };

    const productPath = `products/${productId}`;
    const productRef = doc(db, 'products', productId);

    try {
      if (isNew) {
        const createPayload: Record<string, unknown> = {
          ...basePayload,
          id: productId,
          ownerUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (typeof saved.isFavoritePick === 'boolean') {
          createPayload.isFavoritePick = saved.isFavoritePick;
        }
        if (saved.archivedAt?.trim()) {
          createPayload.archivedAt = saved.archivedAt.trim().slice(0, 60);
        }
        if (saved.missingHint?.trim()) {
          createPayload.missingHint = saved.missingHint.trim().slice(0, 120);
        }
        await setDoc(productRef, createPayload);
      } else {
        await updateDoc(productRef, {
          ...basePayload,
          updatedAt: serverTimestamp(),
          isFavoritePick:
            typeof saved.isFavoritePick === 'boolean'
              ? saved.isFavoritePick
              : deleteField(),
          archivedAt: saved.archivedAt?.trim()
            ? saved.archivedAt.trim().slice(0, 60)
            : deleteField(),
          missingHint: saved.missingHint?.trim()
            ? saved.missingHint.trim().slice(0, 120)
            : deleteField(),
        });
      }
    } catch (error) {
      handleFirestoreError(
        error,
        isNew ? OperationType.CREATE : OperationType.UPDATE,
        productPath
      );
    }

    await appendAuditEntry(
      isNew
        ? saved.publishStatus === 'draft'
          ? 'Création brouillon'
          : 'Publication'
        : 'Modification',
      cleanedRef,
      `${basePayload.name} (${basePayload.publishStatus})`
    );

    if (isNew) {
      setAdminConfirmation({
        type: 'added',
        title: 'Modèle ajouté avec succès',
        detail: `« ${basePayload.name} » (Réf. ${cleanedRef}) a bien été ajouté au catalogue.`,
      });
      showToast(`Modèle ${cleanedRef} ajouté avec succès`);
    } else {
      showToast(`Modèle ${cleanedRef} mis à jour`);
    }
    return true;
  };

  const handleUploadImage = useCallback(
    async (
      dataUrl: string
    ): Promise<{ url?: string; storage?: string; error?: string }> => {
      if (!firebaseUser || !adminAuthenticated) {
        return { error: 'Session administrateur expirée, reconnectez-vous' };
      }
      try {
        const sendUpload = async (forceRefresh: boolean) => {
          const token = await firebaseUser.getIdToken(forceRefresh);
          return fetch('/api/atelier/upload-image', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Requested-With': 'XMLHttpRequest',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ dataUrl }),
          });
        };

        let res = await sendUpload(false);
        if (res.status === 401) {
          res = await sendUpload(true);
        }
        const data = (await res.json()) as {
          url?: string;
          storage?: string;
          error?: string;
          code?: string;
        };
        if (!res.ok || !data.url) {
          console.error(
            'Upload image failed:',
            res.status,
            data.error || JSON.stringify(data)
          );
          return {
            error: data.error || 'Échec du téléversement de la photo',
          };
        }
        return { url: data.url, storage: data.storage };
      } catch {
        return { error: 'Erreur réseau lors du téléversement' };
      }
    },
    [firebaseUser, adminAuthenticated]
  );

  const updateProductPartial = async (
    updated: Product,
    fields: Record<string, unknown>,
    auditAction: string,
    auditDetail: string,
    toastMsg: string
  ) => {
    if (!firebaseUser || !adminAuthenticated) {
      showToast('Session administrateur requise');
      return;
    }
    const productPath = `products/${updated.id}`;
    try {
      await updateDoc(doc(db, 'products', updated.id), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, productPath);
    }
    await appendAuditEntry(auditAction, updated.ref, auditDetail);
    showToast(toastMsg);
  };

  const handleToggleStockRush = (productId: string) => {
    const item = products.find((p) => p.id === productId);
    if (!item) return;
    const nextStock =
      item.stockStatus === 'out_of_stock' ? 'available' : 'out_of_stock';
    updateProductPartial(
      item,
      { stockStatus: nextStock },
      'Stock mis à jour',
      nextStock === 'out_of_stock'
        ? `${item.name} basculé en Épuisé`
        : `${item.name} réapprovisionné`,
      nextStock === 'out_of_stock'
        ? `${item.ref} marqué Épuisé`
        : `${item.ref} marqué Disponible`
    );
  };

  const handleTogglePublish = (productId: string) => {
    const item = products.find((p) => p.id === productId);
    if (!item) return;
    const nextPub = item.publishStatus === 'published' ? 'draft' : 'published';
    if (
      nextPub === 'published' &&
      (item.images.length === 0 || !item.category.trim() || item.name.trim().length < 2)
    ) {
      showToast(
        'RG01 : ajoutez au moins une photo, un nom et une catégorie avant publication'
      );
      return;
    }
    updateProductPartial(
      item,
      { publishStatus: nextPub, missingHint: deleteField() },
      nextPub === 'published' ? 'Publication' : 'Masquage',
      `${item.name} passé en ${nextPub === 'published' ? 'Publié' : 'Brouillon'}`,
      nextPub === 'published'
        ? `${item.ref} publié sur le catalogue`
        : `${item.ref} masqué (brouillon)`
    );
  };

  const handleRestoreArchived = (productId: string) => {
    const item = products.find((p) => p.id === productId);
    if (!item) return;
    if (item.images.length === 0 || !item.category.trim()) {
      showToast('RG01 : complétez photo et catégorie avant de publier');
      return;
    }
    updateProductPartial(
      item,
      { publishStatus: 'published', archivedAt: deleteField() },
      'Restauration',
      `${item.name} restauré et publié`,
      `${item.ref} restauré dans le catalogue`
    );
  };

  const handleArchiveArticle = (productId: string) => {
    const item = products.find((p) => p.id === productId);
    if (!item) return;
    updateProductPartial(
      item,
      { publishStatus: 'archived', archivedAt: "Aujourd'hui" },
      'Archivage',
      `${item.name} archivé`,
      `${item.ref} archivé`
    );
  };

  const handleDuplicateArticle = async (item: Product) => {
    let candidateRef = '';
    do {
      const num = Math.floor(100 + Math.random() * 900);
      candidateRef = `MK-${num}`;
    } while (
      products.some((p) => p.ref.toUpperCase() === candidateRef.toUpperCase())
    );

    const copy: Product = {
      ...item,
      id: `prod-${Date.now()}`,
      ref: candidateRef,
      name: `${item.name} (Copie)`.slice(0, 140),
      publishStatus: 'draft',
      createdAt: new Date().toISOString(),
    };
    const ok = await handleSaveProduct(copy, true);
    if (ok) {
      showToast(`Modèle dupliqué en brouillon (${copy.ref})`);
    }
  };

  const handleDeleteArticle = async (productId: string) => {
    if (!firebaseUser || !adminAuthenticated) {
      showToast('Session administrateur requise');
      return;
    }
    const target = products.find((p) => p.id === productId);
    try {
      await deleteDoc(doc(db, 'products', productId));
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `products/${productId}`
      );
    }
    if (target) {
      await appendAuditEntry(
        'Suppression',
        target.ref,
        `${target.name} supprimé`
      );
      setAdminConfirmation({
        type: 'deleted',
        title: 'Modèle supprimé avec succès',
        detail: `« ${target.name} » (Réf. ${target.ref}) a bien été supprimé du catalogue.`,
      });
      showToast(`Modèle ${target.ref} supprimé avec succès`);
    }
  };

  const handleUpdateSettings = async (next: BoutiqueSettings) => {
    if (!firebaseUser || !adminAuthenticated) {
      showToast('Session administrateur requise');
      return;
    }

    const publicPayload = {
      boutiqueName:
        next.boutiqueName.trim().slice(0, 80) || 'La Maison de la Broderie',
      city: next.city.trim().slice(0, 80),
      countryCode: next.countryCode.trim().slice(0, 10),
      whatsappNumber: next.whatsappNumber.replace(/\D/g, '').slice(0, 20),
      whatsappDisplay: next.whatsappDisplay.trim().slice(0, 30),
      currency: next.currency.trim().slice(0, 20) || 'FCFA (XAF)',
    };

    const atelierPayload = {
      adminName: next.adminName.trim().slice(0, 60) || 'Atelier',
      adminInitials:
        next.adminInitials.trim().slice(0, 4).toUpperCase() || 'MK',
      categories: sanitizeTagList(next.categories, 60, 60),
      fabrics: sanitizeTagList(next.fabrics, 60, 60),
      embroideries: sanitizeTagList(next.embroideries, 60, 60),
      sizes: sanitizeTagList(next.sizes, 60, 30),
    };

    try {
      const publicRef = doc(db, 'settings', 'public');
      const publicSnap = await getDoc(publicRef);
      if (publicSnap.exists()) {
        await updateDoc(publicRef, {
          ...publicPayload,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(publicRef, {
          ...publicPayload,
          ownerUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setHasPublicSettingsDoc(true);
    } catch (error) {
      handleFirestoreError(
        error,
        hasPublicSettingsDoc ? OperationType.UPDATE : OperationType.CREATE,
        'settings/public'
      );
    }

    try {
      const atelierRef = doc(db, 'settings', 'atelier');
      const atelierSnap = await getDoc(atelierRef);
      if (atelierSnap.exists()) {
        await updateDoc(atelierRef, {
          ...atelierPayload,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(atelierRef, {
          ...atelierPayload,
          ownerUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setHasAtelierSettingsDoc(true);
    } catch (error) {
      handleFirestoreError(
        error,
        hasAtelierSettingsDoc ? OperationType.UPDATE : OperationType.CREATE,
        'settings/atelier'
      );
    }

    await appendAuditEntry(
      'Paramètres boutique',
      'BOUTIQUE',
      `Mise à jour configuration (${publicPayload.boutiqueName})`
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#fbf8fc] text-[#1b1b1e]">
      <AppHeader
        activeView={activeView}
        favoritesCount={validFavoritesCount}
        settings={settings}
        activeProduct={activeView === 'detail' ? selectedProduct : null}
        isAdminAuthenticated={adminAuthenticated}
        onNavigate={navigateTo}
        onBack={() =>
          navigateTo(
            activeView === 'admin-form'
              ? 'admin'
              : previousView === 'detail' || previousView === 'admin-form'
              ? 'catalogue'
              : previousView
          )
        }
        onFocusSearch={handleFocusSearch}
        onAdminLogout={handleAdminLogout}
      />

      <main className="flex-1 pt-16">
        {activeView === 'catalogue' && (
          <CatalogView
            products={products}
            favorites={favorites}
            settings={settings}
            searchInputRef={searchInputRef}
            advancedFilters={advancedFilters}
            onResetAdvancedFilters={() =>
              setAdvancedFilters({
                stockOnly: 'all',
                size: 'all',
                collection: 'all',
              })
            }
            onOpenFilterDrawer={() => setFilterDrawerOpen(true)}
            onSelectProduct={handleSelectProduct}
            onToggleFavorite={handleToggleFavorite}
            onShowToast={showToast}
          />
        )}

        {activeView === 'favoris' && (
          <FavoritesView
            products={products}
            favorites={favorites}
            settings={settings}
            onSelectProduct={handleSelectProduct}
            onToggleFavorite={handleToggleFavorite}
            onBackToCatalog={() => navigateTo('catalogue')}
          />
        )}

        {activeView === 'detail' && selectedProduct && (
          <ProductDetailView
            product={selectedProduct}
            isFavorite={favorites.includes(selectedProduct.id)}
            settings={settings}
            onToggleFavorite={handleToggleFavorite}
            onShowToast={showToast}
          />
        )}

        {isInAtelier && !adminAuthenticated && (
          authReady ? (
            <AtelierAuthGate
              currentUser={firebaseUser}
              onBackToStore={() => navigateTo('catalogue')}
            />
          ) : (
            <div className="max-w-md mx-auto px-4 pt-20 text-center text-sm text-[#57423b]">
              Vérification de votre session Google...
            </div>
          )
        )}

        {activeView === 'admin' && adminAuthenticated && (
          <AdminDashboardView
            products={products}
            settings={settings}
            auditLog={auditLog}
            confirmationMessage={adminConfirmation}
            onDismissConfirmation={() => setAdminConfirmation(null)}
            onUpdateSettings={handleUpdateSettings}
            onAddArticle={() => {
              setEditingProduct(null);
              navigateTo('admin-form');
            }}
            onEditArticle={(item) => {
              setEditingProduct(item);
              navigateTo('admin-form');
            }}
            onViewPublicProduct={handleSelectProduct}
            onToggleStockRush={handleToggleStockRush}
            onTogglePublish={handleTogglePublish}
            onRestoreArchived={handleRestoreArchived}
            onArchiveArticle={handleArchiveArticle}
            onDuplicateArticle={handleDuplicateArticle}
            onDeleteArticle={handleDeleteArticle}
            onShowToast={showToast}
          />
        )}

        {activeView === 'admin-form' && adminAuthenticated && (
          <AdminArticleFormView
            editingProduct={editingProduct}
            existingRefs={products.map((p) => p.ref)}
            settings={settings}
            catalogOptions={adminCatalogOptions}
            cloudinaryConfigured={cloudinaryConfigured}
            onRegisterOption={async (group, value) => {
              const cleaned = value.trim();
              if (!cleaned) return;
              const currentList = settings[group] || [];
              if (
                currentList.some(
                  (x) => x.toLowerCase() === cleaned.toLowerCase()
                )
              ) {
                return;
              }
              await handleUpdateSettings({
                ...settings,
                [group]: [...currentList, cleaned],
              });
            }}
            onUploadImage={handleUploadImage}
            onSaveProduct={handleSaveProduct}
            onCancel={() => navigateTo('admin')}
            onViewPublicProduct={(prod) => {
              setSelectedProductId(prod.id);
              navigateTo('detail');
            }}
            onShowToast={showToast}
          />
        )}
      </main>

      <BottomNav
        activeView={activeView}
        favoritesCount={validFavoritesCount}
        activeFilterCount={activeFilterCount}
        onNavigate={navigateTo}
        onOpenFilters={() => {
          if (activeView !== 'catalogue') navigateTo('catalogue');
          setFilterDrawerOpen(true);
        }}
      />

      <FilterDrawer
        isOpen={filterDrawerOpen}
        filters={advancedFilters}
        collections={collections}
        sizes={availableSizes}
        resultCount={drawerResultCount}
        onChange={setAdvancedFilters}
        onResetAll={() =>
          setAdvancedFilters({
            stockOnly: 'all',
            size: 'all',
            collection: 'all',
          })
        }
        onClose={() => setFilterDrawerOpen(false)}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-8 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-[#303033] text-[#f3f0f4] text-xs font-semibold shadow-xl flex items-center gap-2 whitespace-nowrap max-w-[90vw]"
        >
          <CheckCircle2 className="w-4 h-4 text-[#66ff8e] shrink-0" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
