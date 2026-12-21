import { useState } from 'react';
import { Utensils } from 'lucide-react';
import type { ImageKey } from '../../shared/types';
import { getImagePath } from '../utils/imageMap';

interface FoodImageProps {
  imageKey?: ImageKey | string;
  alt: string;
  className?: string;
}

export function FoodImage({ imageKey, alt, className = '' }: FoodImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-[#FFF4EE] to-[#F2F3F5] text-[#FF5200]/70 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Utensils className="h-6 w-6" />
      </div>
    );
  }

  return (
    <img
      src={getImagePath(imageKey)}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
