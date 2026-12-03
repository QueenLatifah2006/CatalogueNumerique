import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { getOptimizedImageUrl } from '../utils/whatsapp';

export const MaisonKLogo: React.FC<{ className?: string }> = ({
  className = 'w-8 h-8',
}) => (
  <svg
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect width="40" height="40" rx="10" fill="#9f3c16" />
    <rect
      x="3"
      y="3"
      width="34"
      height="34"
      rx="8"
      stroke="#ffdbcf"
      strokeOpacity="0.45"
      strokeWidth="1.2"
    />
    <path
      d="M12.5 29V11H15.8V19.1L23.7 11H27.9L19.6 19.3L28.3 29H23.9L17.2 21.3L15.8 22.7V29H12.5Z"
      fill="#ffffff"
    />
    <circle cx="27" cy="11.5" r="1.8" fill="#ffdcc3" />
  </svg>
);

interface ProductImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  variant?: 'thumb' | 'detail' | 'original';
}

export const ProductImage: React.FC<ProductImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackTitle,
  variant = 'thumb',
}) => {
  const [hasError, setHasError] = useState(false);

  const trimmedSrc = typeof src === 'string' ? src.trim() : '';
  const isSafeImageUrl = /^https?:\/\/.+/i.test(trimmedSrc);

  if (!isSafeImageUrl || hasError) {
    return (
      <div className="w-full h-full bg-gradient-to-br from-[#f0edf1] via-[#eae7eb] to-[#ffdbcf]/50 flex flex-col items-center justify-center p-4 text-center">
        <div className="w-11 h-11 rounded-full bg-white/80 flex items-center justify-center text-[#9f3c16] shadow-xs mb-2">
          <Sparkles className="w-5 h-5" />
        </div>
        <span className="font-display text-xs font-semibold text-[#57423b] line-clamp-2">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={getOptimizedImageUrl(trimmedSrc, variant)}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
      loading="lazy"
    />
  );
};
