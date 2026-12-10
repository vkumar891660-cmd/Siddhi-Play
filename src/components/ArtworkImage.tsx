import { useEffect, useState } from 'react';
import { Disc3 } from 'lucide-react';

interface ArtworkImageProps {
  src?: string;
  fallbackSrc?: string;
  alt: string;
  className?: string;
}

export function ArtworkImage({
  src,
  fallbackSrc,
  alt,
  className = '',
}: ArtworkImageProps) {
  const [stage, setStage] = useState<'primary' | 'fallback' | 'empty'>('primary');

  useEffect(() => {
    setStage('primary');
  }, [src, fallbackSrc]);

  const activeSrc =
    stage === 'primary'
      ? src
      : stage === 'fallback'
      ? fallbackSrc
      : undefined;

  if (!activeSrc || stage === 'empty') {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-[#0F2352] via-[#132E6B] to-[#08122E] text-sky-300 ${className}`}
        aria-label={alt}
      >
        <Disc3 className="w-1/2 h-1/2 opacity-75" />
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => {
        if (stage === 'primary' && fallbackSrc && fallbackSrc !== src) {
          setStage('fallback');
        } else {
          setStage('empty');
        }
      }}
      className={`object-cover ${className}`}
    />
  );
}
