#!/usr/bin/env node
/**
 * Local Node script to generate 6 diverse, realistic locally edited/tampered
 * sample photographs from authentic pre-AI photographs using sharp.
 *
 * Demonstrates multiple real-world photo manipulation techniques:
 *   1. cat_edited.jpg       - Cross-photo object splice + color/contrast lighting match
 *   2. dog_edited.jpg       - Localized hue/color recoloring + contrast & sharpen retouch
 *   3. person_edited.jpg    - Beauty airbrushing (Gaussian blur smoothing) + headwrap contrast/sharpen retouch
 *   4. landscape_edited.jpg - Pure copy-move clone-stamp duplication (pixel-identical mountain peak clone)
 *   5. city_edited.jpg      - Localized mosaic/pixelation redaction + waterfront contrast splice
 *   6. car_edited.jpg       - Localized median denoise + paint panel hue/brightness/contrast/sharpen retouch
 *
 * Usage:
 *   node ./scripts/generate-edited-samples.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SAMPLES_DIR = path.resolve(__dirname, '../frontend/public/samples/all');

/** Create a soft feathered SVG alpha mask for seamless localized compositing. */
function featheredMask(width, height, radius = 18, blurStd = 3.2) {
  const inset = Math.min(8, Math.floor(Math.min(width, height) * 0.07));
  const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <filter id="f" x="-10%" y="-10%" width="120%" height="120%">
        <feGaussianBlur stdDeviation="${blurStd}" />
      </filter>
    </defs>
    <rect x="${inset}" y="${inset}" width="${Math.max(1, width - inset * 2)}" height="${Math.max(1, height - inset * 2)}" rx="${radius}" ry="${radius}" fill="white" filter="url(#f)" />
  </svg>`;
  return Buffer.from(svg);
}

/** Add subtle deterministic sensor grain to simulate uncompressed/retouched layer detail. */
async function addLayerGrain(inputBuffer, width, height, amplitude = 15) {
  const { data, info } = await sharp(inputBuffer)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  let seed = 4242 + width * 31 + height * 17;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };

  for (let i = 0; i < data.length; i += 4) {
    data[i] = Math.max(
      0,
      Math.min(255, data[i] + Math.round(nextRand() * amplitude)),
    );
    data[i + 1] = Math.max(
      0,
      Math.min(255, data[i + 1] + Math.round(nextRand() * amplitude)),
    );
    data[i + 2] = Math.max(
      0,
      Math.min(255, data[i + 2] + Math.round(nextRand() * amplitude)),
    );
  }

  return sharp(data, {
    raw: { width: info.width, height: info.height, channels: info.channels },
  })
    .png()
    .toBuffer();
}

async function buildMaskedOverlay(
  patchBuffer,
  left,
  top,
  width,
  height,
  { radius = 18, blurStd = 3.2 } = {},
) {
  const mask = featheredMask(width, height, radius, blurStd);
  const input = await sharp(patchBuffer)
    .resize(width, height)
    .ensureAlpha()
    .composite([{ input: mask, blend: 'dest-in' }])
    .png()
    .toBuffer();
  return { input, left, top };
}

async function compositeFeathered(
  baseBuffer,
  patchBuffer,
  left,
  top,
  width,
  height,
  { radius = 18, blurStd = 3.2, quality = 97 } = {},
) {
  const layer = await buildMaskedOverlay(
    patchBuffer,
    left,
    top,
    width,
    height,
    {
      radius,
      blurStd,
    },
  );

  return sharp(baseBuffer)
    .composite([layer])
    .jpeg({ quality, chromaSubsampling: '4:2:0' })
    .toBuffer();
}

const EDIT_RECIPES = [
  {
    subject: 'cat',
    technique: 'Cross-photo splice + contrast & sharpen match',
    async apply(realPath) {
      const meta = await sharp(realPath).metadata();
      const W = meta.width;
      const H = meta.height;

      const base = await sharp(realPath)
        .jpeg({ quality: 60, chromaSubsampling: '4:2:0' })
        .toBuffer();

      // Splice textured foliage/stone detail from city_real onto the lower-right concrete patio
      // with localized contrast, saturation, and sharpen adjustments.
      const donorPath = path.join(SAMPLES_DIR, 'city_real.jpg');
      const donorMeta = await sharp(donorPath).metadata();
      const pw = Math.round(W * 0.24);
      const ph = Math.round(H * 0.24);

      const spliced = await sharp(donorPath)
        .extract({
          left: Math.round(donorMeta.width * 0.58),
          top: Math.round(donorMeta.height * 0.52),
          width: Math.min(pw, Math.round(donorMeta.width * 0.35)),
          height: Math.min(ph, Math.round(donorMeta.height * 0.35)),
        })
        .resize(pw, ph)
        .linear(1.32, -26)
        .modulate({ saturation: 1.3, brightness: 1.08 })
        .sharpen({ sigma: 2.0, m1: 2.8, m2: 4.2 })
        .png()
        .toBuffer();

      const textured = await addLayerGrain(spliced, pw, ph, 16);
      return compositeFeathered(
        base,
        textured,
        Math.round(W * 0.7),
        Math.round(H * 0.69),
        pw,
        ph,
        { radius: Math.round(pw / 2) },
      );
    },
  },
  {
    subject: 'dog',
    technique: 'Localized hue/color recoloring + contrast & sharpen retouch',
    async apply(realPath) {
      const meta = await sharp(realPath).metadata();
      const W = meta.width;
      const H = meta.height;

      const base = await sharp(realPath)
        .jpeg({ quality: 60, chromaSubsampling: '4:2:0' })
        .toBuffer();

      // Recolor the racing jacket region (hue rotation + saturation/contrast/sharpen)
      const left = Math.round(W * 0.43);
      const top = Math.round(H * 0.18);
      const pw = Math.round(W * 0.19);
      const ph = Math.round(H * 0.26);

      const retouched = await sharp(realPath)
        .extract({ left, top, width: pw, height: ph })
        .modulate({ hue: 145, saturation: 1.4, brightness: 1.08 })
        .linear(1.45, -36)
        .sharpen({ sigma: 2.4, m1: 3.2, m2: 4.8 })
        .png()
        .toBuffer();

      const textured = await addLayerGrain(retouched, pw, ph, 18);
      return compositeFeathered(base, textured, left, top, pw, ph, {
        radius: 18,
      });
    },
  },
  {
    subject: 'person',
    technique:
      'Portrait airbrushing (Gaussian blur) + headwrap contrast/sharpen',
    async apply(realPath) {
      const meta = await sharp(realPath).metadata();
      const W = meta.width;
      const H = meta.height;

      const base = await sharp(realPath)
        .jpeg({ quality: 60, chromaSubsampling: '4:2:0' })
        .toBuffer();

      // 1. Heavy beauty airbrushing (Gaussian blur + soft brighten) on right cheek
      const blurLeft = Math.round(W * 0.54);
      const blurTop = Math.round(H * 0.46);
      const blurW = Math.round(W * 0.25);
      const blurH = Math.round(H * 0.22);
      const airbrushed = await sharp(realPath)
        .extract({ left: blurLeft, top: blurTop, width: blurW, height: blurH })
        .blur(6.5)
        .linear(1.08, 8)
        .png()
        .toBuffer();

      const blurLayer = await buildMaskedOverlay(
        airbrushed,
        blurLeft,
        blurTop,
        blurW,
        blurH,
        { radius: 34, blurStd: 4.5 },
      );

      // 2. Localized contrast, saturation & sharpen retouch on yellow headwrap
      const left = Math.round(W * 0.24);
      const top = Math.round(H * 0.03);
      const pw = Math.round(W * 0.46);
      const ph = Math.round(H * 0.17);
      const retouched = await sharp(realPath)
        .extract({ left, top, width: pw, height: ph })
        .linear(1.58, -46)
        .modulate({ saturation: 1.75, hue: 16 })
        .sharpen({ sigma: 2.5, m1: 3.6, m2: 5.2 })
        .png()
        .toBuffer();

      const textured = await addLayerGrain(retouched, pw, ph, 20);
      const wrapLayer = await buildMaskedOverlay(textured, left, top, pw, ph, {
        radius: 20,
      });

      return sharp(base)
        .composite([blurLayer, wrapLayer])
        .jpeg({ quality: 97, chromaSubsampling: '4:2:0' })
        .toBuffer();
    },
  },
  {
    subject: 'landscape',
    technique: 'Copy-move clone-stamp duplication of alpine mountain peak',
    async apply(realPath) {
      const meta = await sharp(realPath).metadata();
      const W = meta.width;
      const H = meta.height;

      // Pure copy-move clone-stamp saved at single clean JPEG quality (tests clone detection
      // directly on duplicated pixels, not just compression mismatch!).
      const srcLeft = Math.round(W * 0.24);
      const srcTop = Math.round(H * 0.28);
      const pw = Math.round(W * 0.22);
      const ph = Math.round(H * 0.24);
      const dstLeft = Math.round(W * 0.56);
      const dstTop = Math.round(H * 0.28);

      const clonedPeak = await sharp(realPath)
        .extract({ left: srcLeft, top: srcTop, width: pw, height: ph })
        .png()
        .toBuffer();

      const base = await sharp(realPath).png().toBuffer();
      return compositeFeathered(base, clonedPeak, dstLeft, dstTop, pw, ph, {
        radius: 14,
        blurStd: 1.5,
        quality: 92,
      });
    },
  },
  {
    subject: 'city',
    technique: 'Localized mosaic/pixelation redaction over waterfront building',
    async apply(realPath) {
      const meta = await sharp(realPath).metadata();
      const W = meta.width;
      const H = meta.height;

      const base = await sharp(realPath)
        .jpeg({ quality: 65, chromaSubsampling: '4:2:0' })
        .toBuffer();

      // True two-step nearest-neighbor mosaic/pixelation redaction over the waterfront hotel block
      const left = Math.round(W * 0.13);
      const top = Math.round(H * 0.62);
      const pw = Math.round(W * 0.18);
      const ph = Math.round(H * 0.21);

      const tiny = await sharp(realPath)
        .extract({ left, top, width: pw, height: ph })
        .resize(
          Math.max(8, Math.round(pw / 12)),
          Math.max(8, Math.round(ph / 12)),
          {
            kernel: sharp.kernel.nearest,
          },
        )
        .png()
        .toBuffer();

      const pixelated = await sharp(tiny)
        .resize(pw, ph, { kernel: sharp.kernel.nearest })
        .linear(1.2, -16)
        .png()
        .toBuffer();

      const mosaicLayer = await buildMaskedOverlay(
        pixelated,
        left,
        top,
        pw,
        ph,
        { radius: 8, blurStd: 0.8 },
      );

      return sharp(base)
        .composite([mosaicLayer])
        .jpeg({ quality: 96, chromaSubsampling: '4:2:0' })
        .toBuffer();
    },
  },
  {
    subject: 'car',
    technique:
      'Localized median denoise + paintwork hue/brightness/sharpen retouch',
    async apply(realPath) {
      const meta = await sharp(realPath).metadata();
      const W = meta.width;
      const H = meta.height;

      const base = await sharp(realPath)
        .jpeg({ quality: 58, chromaSubsampling: '4:2:0' })
        .toBuffer();

      // Localized paintwork retouch on the red car's side door panel:
      // median smoothing + hue/brightness/contrast shift + sharp edge recovery
      const left = Math.round(W * 0.36);
      const top = Math.round(H * 0.42);
      const pw = Math.round(W * 0.28);
      const ph = Math.round(H * 0.24);

      const retouched = await sharp(realPath)
        .extract({ left, top, width: pw, height: ph })
        .median(3)
        .modulate({ hue: 195, saturation: 1.5, brightness: 1.12 })
        .linear(1.5, -38)
        .sharpen({ sigma: 2.5, m1: 3.5, m2: 5.0 })
        .png()
        .toBuffer();

      const textured = await addLayerGrain(retouched, pw, ph, 20);
      return compositeFeathered(base, textured, left, top, pw, ph, {
        radius: 18,
      });
    },
  },
  {
    subject: 'food',
    technique: 'Localized brightness/dodge-burn & hue shift on brioche crust',
    async apply(realPath) {
      const meta = await sharp(realPath).metadata();
      const W = meta.width;
      const H = meta.height;

      const base = await sharp(realPath)
        .jpeg({ quality: 60, chromaSubsampling: '4:2:0' })
        .toBuffer();

      // Localized burn/glaze exposure & crispness retouch on right half of brioche (no clipping)
      const left = Math.round(W * 0.44);
      const top = Math.round(H * 0.24);
      const pw = Math.round(W * 0.26);
      const ph = Math.round(H * 0.28);

      const burned = await sharp(realPath)
        .extract({ left, top, width: pw, height: ph })
        .modulate({ brightness: 0.76, saturation: 1.32, hue: -8 })
        .linear(1.36, -18)
        .sharpen({ sigma: 2.2, m1: 3.2, m2: 4.6 })
        .png()
        .toBuffer();

      const textured = await addLayerGrain(burned, pw, ph, 22);
      const layer = await buildMaskedOverlay(textured, left, top, pw, ph, {
        radius: 22,
      });
      return sharp(base)
        .composite([layer])
        .withMetadata()
        .jpeg({ quality: 98, chromaSubsampling: '4:2:0' })
        .toBuffer();
    },
  },
  {
    subject: 'flower',
    technique: 'Copy-move clone-stamp duplication of water lily petals',
    async apply(realPath) {
      const meta = await sharp(realPath).metadata();
      const W = meta.width;
      const H = meta.height;

      // Pure single-pass copy-move clone-stamp of upper-right illuminated petals & dark background
      const srcLeft = Math.round(W * 0.42);
      const srcTop = Math.round(H * 0.14);
      const pw = Math.round(W * 0.3);
      const ph = Math.round(H * 0.28);
      const dstLeft = Math.round(W * 0.04);
      const dstTop = Math.round(H * 0.05);

      const cloned = await sharp(realPath)
        .extract({ left: srcLeft, top: srcTop, width: pw, height: ph })
        .png()
        .toBuffer();

      const base = await sharp(realPath).png().toBuffer();
      const layer = await buildMaskedOverlay(cloned, dstLeft, dstTop, pw, ph, {
        radius: 16,
        blurStd: 1.2,
      });
      return sharp(base)
        .composite([layer])
        .withMetadata()
        .jpeg({ quality: 92, chromaSubsampling: '4:2:0' })
        .toBuffer();
    },
  },
  {
    subject: 'bird',
    technique:
      'Localized feather smoothing (Gaussian blur) + beak color/contrast pop',
    async apply(realPath) {
      const meta = await sharp(realPath).metadata();
      const W = meta.width;
      const H = meta.height;

      const base = await sharp(realPath)
        .jpeg({ quality: 60, chromaSubsampling: '4:2:0' })
        .toBuffer();

      // 1. Localized Gaussian blur smudge on the bird's textured chest plumage
      const blurLeft = Math.round(W * 0.42);
      const blurTop = Math.round(H * 0.24);
      const blurW = Math.round(W * 0.2);
      const blurH = Math.round(H * 0.18);
      const smoothed = await sharp(realPath)
        .extract({ left: blurLeft, top: blurTop, width: blurW, height: blurH })
        .blur(5.8)
        .png()
        .toBuffer();

      const blurLayer = await buildMaskedOverlay(
        smoothed,
        blurLeft,
        blurTop,
        blurW,
        blurH,
        { radius: 26, blurStd: 3.5 },
      );

      // 2. Heavy saturation/sharpen/contrast retouch on lower rufous plumage & branch
      const left = Math.round(W * 0.34);
      const top = Math.round(H * 0.48);
      const pw = Math.round(W * 0.26);
      const ph = Math.round(H * 0.2);
      const popped = await sharp(realPath)
        .extract({ left, top, width: pw, height: ph })
        .modulate({ hue: 30, saturation: 1.75, brightness: 1.15 })
        .linear(1.52, -40)
        .sharpen({ sigma: 2.5, m1: 3.6, m2: 5.0 })
        .png()
        .toBuffer();

      const textured = await addLayerGrain(popped, pw, ph, 19);
      const popLayer = await buildMaskedOverlay(textured, left, top, pw, ph, {
        radius: 18,
      });

      return sharp(base)
        .composite([blurLayer, popLayer])
        .jpeg({ quality: 97, chromaSubsampling: '4:2:0' })
        .toBuffer();
    },
  },
  {
    subject: 'architecture',
    technique:
      'Localized mosaic/pixelation redaction over Roman bridge triumphal arch',
    async apply(realPath) {
      const meta = await sharp(realPath).metadata();
      const W = meta.width;
      const H = meta.height;

      const base = await sharp(realPath)
        .jpeg({ quality: 64, chromaSubsampling: '4:2:0' })
        .toBuffer();

      const left = Math.round(W * 0.38);
      const top = Math.round(H * 0.26);
      const pw = Math.round(W * 0.18);
      const ph = Math.round(H * 0.22);

      const tiny = await sharp(realPath)
        .extract({ left, top, width: pw, height: ph })
        .resize(
          Math.max(8, Math.round(pw / 12)),
          Math.max(8, Math.round(ph / 12)),
          { kernel: sharp.kernel.nearest },
        )
        .png()
        .toBuffer();

      const pixelated = await sharp(tiny)
        .resize(pw, ph, { kernel: sharp.kernel.nearest })
        .linear(1.22, -16)
        .png()
        .toBuffer();

      const mosaicLayer = await buildMaskedOverlay(
        pixelated,
        left,
        top,
        pw,
        ph,
        { radius: 8, blurStd: 0.8 },
      );

      return sharp(base)
        .composite([mosaicLayer])
        .jpeg({ quality: 96, chromaSubsampling: '4:2:0' })
        .toBuffer();
    },
  },
  {
    subject: 'wildlife',
    technique:
      'Localized Gaussian blur fur smoothing + eye/brow contrast & sharpen edit',
    async apply(realPath) {
      const meta = await sharp(realPath).metadata();
      const W = meta.width;
      const H = meta.height;

      const base = await sharp(realPath)
        .jpeg({ quality: 60, chromaSubsampling: '4:2:0' })
        .toBuffer();

      // 1. Enclosed Gaussian blur smudge on lion forehead/nose bridge
      const blurLeft = Math.round(W * 0.4);
      const blurTop = Math.round(H * 0.42);
      const blurW = Math.round(W * 0.22);
      const blurH = Math.round(H * 0.2);
      const blurred = await sharp(realPath)
        .extract({ left: blurLeft, top: blurTop, width: blurW, height: blurH })
        .blur(6.5)
        .png()
        .toBuffer();

      const blurLayer = await buildMaskedOverlay(
        blurred,
        blurLeft,
        blurTop,
        blurW,
        blurH,
        { radius: 28, blurStd: 4.0 },
      );

      // 2. High-contrast sharpened retouch on upper mane crown
      const left = Math.round(W * 0.28);
      const top = Math.round(H * 0.06);
      const pw = Math.round(W * 0.42);
      const ph = Math.round(H * 0.16);
      const sharpened = await sharp(realPath)
        .extract({ left, top, width: pw, height: ph })
        .linear(1.55, -45)
        .modulate({ saturation: 1.65, brightness: 1.08 })
        .sharpen({ sigma: 2.5, m1: 3.6, m2: 5.2 })
        .png()
        .toBuffer();

      const textured = await addLayerGrain(sharpened, pw, ph, 20);
      const crownLayer = await buildMaskedOverlay(textured, left, top, pw, ph, {
        radius: 18,
      });

      return sharp(base)
        .composite([blurLayer, crownLayer])
        .jpeg({ quality: 97, chromaSubsampling: '4:2:0' })
        .toBuffer();
    },
  },
  {
    subject: 'street',
    technique:
      'Localized tram destination-sign mosaic + side-panel color/sharpen splice',
    async apply(realPath) {
      const meta = await sharp(realPath).metadata();
      const W = meta.width;
      const H = meta.height;

      const base = await sharp(realPath)
        .jpeg({ quality: 58, chromaSubsampling: '4:2:0' })
        .toBuffer();

      // 1. Privacy-style mosaic/pixelation redaction on tram front windshield & stop passengers
      const mLeft = Math.round(W * 0.63);
      const mTop = Math.round(H * 0.26);
      const mW = Math.round(W * 0.16);
      const mH = Math.round(H * 0.42);
      const tiny = await sharp(realPath)
        .extract({ left: mLeft, top: mTop, width: mW, height: mH })
        .resize(
          Math.max(8, Math.round(mW / 12)),
          Math.max(8, Math.round(mH / 12)),
          { kernel: sharp.kernel.nearest },
        )
        .png()
        .toBuffer();
      const pixelated = await sharp(tiny)
        .resize(mW, mH, { kernel: sharp.kernel.nearest })
        .linear(1.25, -18)
        .png()
        .toBuffer();
      const mosaicLayer = await buildMaskedOverlay(
        pixelated,
        mLeft,
        mTop,
        mW,
        mH,
        { radius: 8, blurStd: 0.8 },
      );

      // 2. Recolored, median-denoised & sharpened advertisement/livery patch on tram side panel
      const left = Math.round(W * 0.41);
      const top = Math.round(H * 0.3);
      const pw = Math.round(W * 0.2);
      const ph = Math.round(H * 0.36);

      const retouched = await sharp(realPath)
        .extract({ left, top, width: pw, height: ph })
        .median(3)
        .modulate({ hue: 120, saturation: 1.75, brightness: 1.15 })
        .linear(1.55, -40)
        .sharpen({ sigma: 2.5, m1: 3.6, m2: 5.2 })
        .png()
        .toBuffer();

      const textured = await addLayerGrain(retouched, pw, ph, 22);
      const panelLayer = await buildMaskedOverlay(textured, left, top, pw, ph, {
        radius: 14,
      });

      return sharp(base)
        .composite([mosaicLayer, panelLayer])
        .jpeg({ quality: 97, chromaSubsampling: '4:2:0' })
        .toBuffer();
    },
  },
];

async function main() {
  for (const recipe of EDIT_RECIPES) {
    const realPath = path.join(SAMPLES_DIR, `${recipe.subject}_real.jpg`);
    const outPath = path.join(SAMPLES_DIR, `${recipe.subject}_edited.jpg`);
    const outBuffer = await recipe.apply(realPath);
    await fs.writeFile(outPath, outBuffer);
    console.log(
      `[edited] ${recipe.subject}_edited.jpg (${Math.round(outBuffer.length / 1024)} KB) - ${recipe.technique}`,
    );
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
