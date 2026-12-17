import { useState } from 'react';

interface ProductImageProps {
  src: string;
  name: string;
  className?: string;
}

export function ProductImage({ src, name, className = '' }: ProductImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={name}
        className={`flex items-center justify-center bg-sand font-display text-4xl font-bold text-muted ${className}`}
      >
        {name.charAt(0)}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={`bg-sand object-cover ${className}`}
    />
  );
}
