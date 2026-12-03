export type GenderFilter = 'Tous' | 'Femme' | 'Homme' | 'Mixte';

export type ProductCategory = string;

export type FabricType = string;

export type EmbroideryType = string;

export type ProductSize = string;

export type StockStatus = 'available' | 'low_stock' | 'out_of_stock';

export type PublishStatus = 'published' | 'draft' | 'archived';

export interface ProductColor {
  name: string;
  hex: string;
}

export interface Product {
  id: string;
  ref: string;
  name: string;
  category: ProductCategory;
  gender: Exclude<GenderFilter, 'Tous'>;
  collection: string;
  priceFcfa: number | null; // null = Prix sur demande
  fabrics: FabricType[];
  embroidery: EmbroideryType;
  fabricNote: string;
  description: string;
  cut: string;
  finishes: string;
  care: string;
  sizes: ProductSize[];
  colors: ProductColor[];
  images: string[];
  stockStatus: StockStatus;
  publishStatus: PublishStatus;
  isFavoritePick?: boolean; // "Coup de cœur"
  popularityScore: number;
  createdAt: string;
  archivedAt?: string;
  missingHint?: string;
}

export interface BoutiqueSettings {
  boutiqueName: string;
  city: string;
  countryCode: string;
  whatsappNumber: string; // digits only
  whatsappDisplay: string;
  currency: string;
  adminName: string;
  adminInitials: string;
  categories?: string[];
  fabrics?: string[];
  embroideries?: string[];
  sizes?: string[];
}

export interface AuditEntry {
  id: string;
  action: string;
  ref: string;
  actor: string;
  timestamp: string;
  detail: string;
}

export type AppView =
  | 'catalogue'
  | 'favoris'
  | 'detail'
  | 'admin'
  | 'admin-form';
