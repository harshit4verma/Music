import React, { useState, useEffect } from 'react';

const LIGHT_FALLBACK = ['#FFD6E5', '#E4DCFF', '#FFE4D6', '#DCEEFF'];
const DARK_FALLBACK = ['#5B21B6', '#1D4ED8', '#881337', '#4338CA'];

function clampLightTint(r, g, b) {
  // Blend extracted artwork RGB toward bright pastel for crisp Light Mode mesh
  const mix = (c) => Math.round(c * 0.45 + 255 * 0.55);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

function clampDarkTint(r, g, b) {
  // Blend extracted artwork RGB into deep rich jewel tones (never black)
  const mix = (c, base) => Math.round(c * 0.45 + base * 0.55);
  return `rgb(${mix(r, 60)}, ${mix(g, 24)}, ${mix(b, 95)})`;
}

function extractPaletteFromImage(url) {
  return new Promise((resolve, reject) => {
    if (!url) {
      reject(new Error('No URL'));
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 24;
        canvas.height = 24;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('No 2d context');
        ctx.drawImage(img, 0, 0, 24, 24);
        const data = ctx.getImageData(0, 0, 24, 24).data;

        const regions = [
          [0, 0, 12, 12],
          [12, 0, 24, 12],
          [0, 12, 12, 24],
          [12, 12, 24, 24],
        ];

        const colors = regions.map(([x0, y0, x1, y1]) => {
          let r = 0;
          let g = 0;
          let b = 0;
          let count = 0;
          for (let y = y0; y < y1; y++) {
            for (let x = x0; x < x1; x++) {
              const i = (y * 24 + x) * 4;
              r += data[i];
              g += data[i + 1];
              b += data[i + 2];
              count++;
            }
          }
          return [
            Math.round(r / count),
            Math.round(g / count),
            Math.round(b / count),
          ];
        });
        resolve(colors);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = url;
  });
}

export default function AnimatedMeshBackground({ thumbnail, theme = 'light', className = '' }) {
  const [extracted, setExtracted] = useState(null);

  useEffect(() => {
    let active = true;
    if (!thumbnail) {
      return () => {
        active = false;
      };
    }
    extractPaletteFromImage(thumbnail)
      .then((rgbList) => {
        if (active) setExtracted({ url: thumbnail, rgbList });
      })
      .catch(() => {
        if (active) setExtracted(null);
      });
    return () => {
      active = false;
    };
  }, [thumbnail]);

  const activeRgb = extracted && extracted.url === thumbnail ? extracted.rgbList : null;

  const palette =
    theme === 'light'
      ? activeRgb
        ? activeRgb.map(([r, g, b], idx) =>
            idx === 0 ? LIGHT_FALLBACK[0] : clampLightTint(r, g, b)
          )
        : LIGHT_FALLBACK
      : activeRgb
        ? activeRgb.map(([r, g, b]) => clampDarkTint(r, g, b))
        : DARK_FALLBACK;

  const baseGradient =
    theme === 'light'
      ? 'linear-gradient(135deg, #FFF9FB 0%, #FFE4D6 34%, #E4DCFF 68%, #DCEEFF 100%)'
      : 'linear-gradient(135deg, #1E1136 0%, #162A5A 48%, #4A1533 100%)';

  return (
    <div
      className={`pointer-events-none overflow-hidden transition-all duration-700 ${className}`}
      style={{ background: baseGradient }}
      aria-hidden="true"
    >
      {/* Blob 1: Blush Pink / Deep Purple */}
      <div
        className="absolute -top-[15%] -left-[10%] w-[55vw] h-[55vw] min-w-[340px] min-h-[340px] rounded-full blur-[95px] opacity-85 animate-mesh-a transition-colors duration-1000"
        style={{ backgroundColor: palette[0] }}
      />
      {/* Blob 2: Lavender / Midnight Blue */}
      <div
        className="absolute -top-[10%] -right-[10%] w-[52vw] h-[52vw] min-w-[320px] min-h-[320px] rounded-full blur-[100px] opacity-85 animate-mesh-b transition-colors duration-1000"
        style={{ backgroundColor: palette[1] }}
      />
      {/* Blob 3: Peach / Burgundy */}
      <div
        className="absolute -bottom-[18%] left-[12%] w-[50vw] h-[50vw] min-w-[320px] min-h-[320px] rounded-full blur-[100px] opacity-85 animate-mesh-c transition-colors duration-1000"
        style={{ backgroundColor: palette[2] }}
      />
      {/* Blob 4: Sky Blue / Indigo */}
      <div
        className="absolute -bottom-[15%] -right-[8%] w-[48vw] h-[48vw] min-w-[300px] min-h-[300px] rounded-full blur-[95px] opacity-85 animate-mesh-a transition-colors duration-1000"
        style={{ backgroundColor: palette[3] }}
      />
    </div>
  );
}
