import { useState, type CSSProperties } from 'react';
import { Image as ImageIcon } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  style?: CSSProperties;
  draggable?: boolean;
}

export function SafeImage({
  src,
  alt,
  className = '',
  style,
  draggable = false,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-light-surface-container-high to-light-surface-container-highest dark:from-dark-surface-container-high dark:to-dark-surface-container-highest text-light-on-surface-variant dark:text-dark-on-surface-variant ${className}`}
        style={style}
      >
        <ImageIcon className="w-5 h-5 opacity-70" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      draggable={draggable}
      onError={() => setFailed(true)}
      className={className}
      style={style}
    />
  );
}
