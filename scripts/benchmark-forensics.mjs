#!/usr/bin/env node
/**
 * Reproducible forensic benchmark study runner across all curated sample cases
 * in frontend/public/samples/all/ (Real, Similar AI, Edited, Drawing).
 *
 * Usage:
 *   pnpm run benchmark
 *   node --experimental-strip-types ./scripts/benchmark-forensics.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';

import { analyzeImage } from '../frontend/src/features/detection/imageAnalyzer.ts';
import { inspectImageMetadata } from '../frontend/src/features/detection/metadataInspector.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SAMPLES_DIR = path.resolve(__dirname, '../frontend/public/samples/all');

async function runBenchmark() {
  const files = fs
    .readdirSync(SAMPLES_DIR)
    .filter(f => f.endsWith('.jpg'))
    .sort();

  const stats = {
    real: { pass: 0, total: 0 },
    ai: { pass: 0, total: 0 },
    edited: { pass: 0, total: 0 },
    drawing: { pass: 0, total: 0 },
  };

  console.log(
    'STAT | IMAGE                     | VERDICT           | AI% | DRW% | EDT% | R | TOP DETECTED REGION',
  );
  console.log('-'.repeat(152));

  let totalPass = 0;

  for (const fn of files) {
    const fullPath = path.join(SAMPLES_DIR, fn);
    const rawBuf = fs.readFileSync(fullPath);
    const meta = await sharp(rawBuf).metadata();
    const ow = meta.width ?? 1;
    const oh = meta.height ?? 1;

    let w = ow;
    let h = oh;
    if (w > 512 || h > 512) {
      if (w >= h) {
        h = Math.round((h / w) * 512);
        w = 512;
      } else {
        w = Math.round((w / h) * 512);
        h = 512;
      }
    }

    const origRaw = await sharp(rawBuf)
      .resize(w, h, { kernel: 'linear' })
      .ensureAlpha()
      .raw()
      .toBuffer();
    const resavedJpg = await sharp(rawBuf)
      .resize(w, h, { kernel: 'linear' })
      .jpeg({ quality: 90 })
      .toBuffer();
    const resavedRaw = await sharp(resavedJpg).ensureAlpha().raw().toBuffer();

    const metadata = inspectImageMetadata(
      rawBuf.buffer.slice(
        rawBuf.byteOffset,
        rawBuf.byteOffset + rawBuf.byteLength,
      ),
      {
        mimeType: 'image/jpeg',
        fileSizeBytes: rawBuf.byteLength,
        originalWidth: ow,
        originalHeight: oh,
      },
    );

    const imgData = {
      data: new Uint8ClampedArray(origRaw),
      width: w,
      height: h,
      colorSpace: 'srgb',
    };
    const resData = {
      data: new Uint8ClampedArray(resavedRaw),
      width: w,
      height: h,
      colorSpace: 'srgb',
    };

    const result = analyzeImage(imgData, resData, metadata);
    const il = result.illustrationAnalysis;
    const tm = result.tamperingAnalysis;

    let cat = 'real';
    if (fn.includes('_ai.')) cat = 'ai';
    else if (fn.includes('_edited.')) cat = 'edited';
    else if (fn.includes('_drawing.')) cat = 'drawing';

    stats[cat].total++;

    const ok =
      (cat === 'real' &&
        result.verdict.startsWith('REAL') &&
        !il.isDrawing &&
        !tm.isEdited) ||
      (cat === 'ai' && result.verdict === 'AI_GENERATED' && !il.isDrawing) ||
      (cat === 'edited' &&
        result.verdict === 'EDITED' &&
        tm.isEdited &&
        tm.regions.length > 0) ||
      (cat === 'drawing' && result.verdict === 'DRAWING' && il.isDrawing);

    if (ok) {
      stats[cat].pass++;
      totalPass++;
    }

    const rg = tm.regions[0];
    const regTxt = rg
      ? `[${Math.round(rg.x * 100)}%,${Math.round(rg.y * 100)}% ${Math.round(rg.width * 100)}x${Math.round(rg.height * 100)}% sc=${rg.score}] ${rg.reason.slice(0, 48)}`
      : '-';

    console.log(
      `${ok ? 'PASS' : 'MISS'} | ${fn.padEnd(25)} | ${result.verdict.padEnd(17)} | ${String(result.aiLikelihood).padStart(3)} | ${String(il.drawingLikelihood).padStart(4)} | ${String(tm.editLikelihood).padStart(4)} | ${tm.regions.length} | ${regTxt}`,
    );
  }

  console.log('\n--- STUDY SUMMARY ---');
  for (const [cat, s] of Object.entries(stats)) {
    const pct = s.total > 0 ? Math.round((s.pass / s.total) * 100) : 0;
    console.log(`  ${cat.padEnd(10)}: ${s.pass} / ${s.total} (${pct}%)`);
  }
  const overall = Math.round((totalPass / Math.max(1, files.length)) * 100);
  console.log(`  OVERALL   : ${totalPass} / ${files.length} (${overall}%)`);
}

runBenchmark().catch(err => {
  console.error(err);
  process.exit(1);
});
