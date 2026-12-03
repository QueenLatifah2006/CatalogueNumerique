import { Product } from '../types/catalog';

export function formatFcfa(price: number | null): string {
  if (price === null || price <= 0) {
    return 'Prix sur demande';
  }
  return `${price.toLocaleString('fr-FR').replace(/\u202f/g, ' ')} FCFA`;
}

export function getProductPermalink(ref: string): string {
  return `https://la-maison-de-la-broderie.store/p/${ref}`;
}

export function buildWhatsAppOrderMessage(
  product: Product,
  selectedColor?: string,
  selectedSize?: string,
  preferredImageUrl?: string
): string {
  const details: string[] = [];
  if (product.name) details.push(product.name);
  if (product.ref) details.push(`Réf. ${product.ref}`);
  if (selectedColor) details.push(`couleur ${selectedColor}`);
  if (selectedSize) details.push(`taille ${selectedSize}`);
  if (product.priceFcfa !== null && product.priceFcfa > 0) {
    details.push(formatFcfa(product.priceFcfa));
  }

  const rawImage = (preferredImageUrl || product.images[0] || '').trim();
  const photoUrl = rawImage ? getOptimizedImageUrl(rawImage, 'detail') : '';
  const detailsPart = details.length > 0 ? ` (${details.join(' · ')})` : '';
  const photoLine = photoUrl ? `\nPhoto : ${photoUrl}` : '';

  return `Bonsoir, je suis intéressé par ce modèle${detailsPart}.${photoLine}`;
}

export function buildWhatsAppUrl(phoneDigits: string, message: string): string {
  const cleanPhone = phoneDigits.replace(/\D/g, '');
  return cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function getOptimizedImageUrl(
  url: string,
  variant: 'thumb' | 'detail' | 'original' = 'thumb'
): string {
  if (!url || variant === 'original') return url;
  if (!url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) {
    return url;
  }
  const transform =
    variant === 'thumb'
      ? 'f_auto,q_auto,w_600,c_fill'
      : 'f_auto,q_auto:good,w_1400';
  return url.replace('/image/upload/', `/image/upload/${transform}/`);
}

export async function fetchProductImageFile(
  imageUrl: string,
  ref: string
): Promise<File | null> {
  try {
    const response = await fetch(imageUrl, { mode: 'cors' });
    if (!response.ok) return null;
    const blob = await response.blob();
    const ext = blob.type.includes('png')
      ? 'png'
      : blob.type.includes('webp')
      ? 'webp'
      : 'jpg';
    return new File([blob], `modele-${ref}.${ext}`, {
      type: blob.type || 'image/jpeg',
    });
  } catch {
    return null;
  }
}

export async function copyProductImageToClipboard(
  imageUrl: string
): Promise<boolean> {
  if (
    typeof ClipboardItem === 'undefined' ||
    !navigator.clipboard?.write
  ) {
    return false;
  }
  try {
    const response = await fetch(imageUrl, { mode: 'cors' });
    if (!response.ok) return false;
    const blob = await response.blob();

    // Clipboard API requires image/png in most browsers
    let pngBlob = blob;
    if (blob.type !== 'image/png') {
      const bitmap = await createImageBitmap(blob);
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return false;
      ctx.drawImage(bitmap, 0, 0);
      const converted = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/png')
      );
      if (!converted) return false;
      pngBlob = converted;
    }

    await navigator.clipboard.write([
      new ClipboardItem({ 'image/png': pngBlob }),
    ]);
    return true;
  } catch {
    return false;
  }
}

export async function downloadProductVisual(
  imageUrl: string,
  ref: string
): Promise<boolean> {
  try {
    const response = await fetch(imageUrl, { mode: 'cors' });
    if (!response.ok) throw new Error('Fetch failed');
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = `La-Maison-de-la-Broderie-${ref}.jpg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    return true;
  } catch {
    // Fallback: trigger open/save flow without blocking UI
    return false;
  }
}
