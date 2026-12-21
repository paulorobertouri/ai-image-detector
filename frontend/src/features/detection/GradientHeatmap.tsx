import React, { useEffect, useRef } from 'react';

interface GradientHeatmapProps {
  magnitude: Float32Array;
  width: number;
  height: number;
  ariaLabel?: string;
}

/** Maps a normalised value [0,1] to a viridis-like RGBA colour. */
function viridis(t: number): [number, number, number] {
  // Simplified 4-stop viridis approximation
  const stops: [number, number, number, number][] = [
    [0.0, 68, 1, 84],
    [0.33, 59, 82, 139],
    [0.66, 33, 145, 140],
    [1.0, 253, 231, 37],
  ];

  let i = 0;
  while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
  const [t0, r0, g0, b0] = stops[i];
  const [t1, r1, g1, b1] = stops[i + 1];
  const alpha = (t - t0) / (t1 - t0);
  return [
    Math.round(r0 + alpha * (r1 - r0)),
    Math.round(g0 + alpha * (g1 - g0)),
    Math.round(b0 + alpha * (b1 - b0)),
  ];
}

export const GradientHeatmap: React.FC<GradientHeatmapProps> = ({
  magnitude,
  width,
  height,
  ariaLabel = 'Gradient magnitude heatmap',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Find max for normalisation
    let maxVal = 0;
    for (let i = 0; i < magnitude.length; i++) {
      if (magnitude[i] > maxVal) maxVal = magnitude[i];
    }

    const imgData = ctx.createImageData(width, height);
    for (let i = 0; i < width * height; i++) {
      const t = maxVal > 0 ? magnitude[i] / maxVal : 0;
      const [r, g, b] = viridis(Math.min(1, Math.max(0, t)));
      imgData.data[i * 4] = r;
      imgData.data[i * 4 + 1] = g;
      imgData.data[i * 4 + 2] = b;
      imgData.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
  }, [magnitude, width, height]);

  return (
    <canvas
      ref={canvasRef}
      className='h-full w-full rounded-xl object-contain'
      aria-label={ariaLabel}
    />
  );
};
