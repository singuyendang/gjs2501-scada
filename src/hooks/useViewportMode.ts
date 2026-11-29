import { useEffect, useState } from 'react';

export interface ViewportMode {
  width: number;
  height: number;
  isLandscapePhone: boolean; // Rotated smartphone (short height <= 540px, width < 1024px)
  isPortraitPhone: boolean;  // Upright smartphone (width < 768px, height > 540px)
  isCompact: boolean;        // Any phone (portrait or landscape)
}

function readViewport(): ViewportMode {
  if (typeof window === 'undefined') {
    return { width: 1280, height: 800, isLandscapePhone: false, isPortraitPhone: false, isCompact: false };
  }
  const width = window.innerWidth;
  const height = window.innerHeight;
  const isLandscapePhone = height <= 540 && width < 1024 && width > height;
  const isPortraitPhone = width < 768 && !isLandscapePhone;
  return {
    width,
    height,
    isLandscapePhone,
    isPortraitPhone,
    isCompact: isLandscapePhone || isPortraitPhone,
  };
}

export function useViewportMode(): ViewportMode {
  const [vp, setVp] = useState<ViewportMode>(readViewport);

  useEffect(() => {
    const update = () => setVp(readViewport());
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    // Delayed re-read for iOS Safari / Android Chrome post-rotation bar animation
    const onOrient = () => {
      update();
      window.setTimeout(update, 220);
    };
    window.addEventListener('orientationchange', onOrient);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.removeEventListener('orientationchange', onOrient);
    };
  }, []);

  return vp;
}
