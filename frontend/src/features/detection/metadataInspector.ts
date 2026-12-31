import type { MetadataFindings } from './types';

const AI_SIGNATURE_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'Midjourney', regex: /\bmidjourney\b/i },
  { label: 'Stable Diffusion', regex: /stable[\s_-]?diffusion|automatic1111/i },
  { label: 'ComfyUI', regex: /\bcomfyui\b|"class_type"\s*:\s*"KSampler"/i },
  { label: 'DALL-E', regex: /\bdall[·-]?e\b/i },
  { label: 'Adobe Firefly', regex: /adobe\s*firefly/i },
  {
    label: 'Google Imagen / Gemini',
    regex: /\bimagen\b|\bsynthid\b|made with google ai/i,
  },
  {
    label: 'OpenAI / ChatGPT Image',
    regex: /trainedAlgorithmicMedia.*openai|chatgpt.*image/i,
  },
  { label: 'Flux', regex: /\bflux\.?1\b|\bblack forest labs\b/i },
  { label: 'NovelAI', regex: /\bnovelai\b/i },
  { label: 'InvokeAI', regex: /\binvokeai\b/i },
  { label: 'Leonardo AI', regex: /\bleonardo\.?ai\b/i },
  {
    label: 'IPTC Trained Algorithmic Media',
    regex: /trainedAlgorithmicMedia|compositeWithTrainedAlgorithmicMedia/i,
  },
];

const C2PA_REGEX = /\bc2pa\b|c2pa\.actions|jumb.*c2pa|contentcredentials/i;

const EDITING_SOFTWARE_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'Adobe Photoshop', regex: /adobe\s*photoshop|\bphotoshop\b/i },
  { label: 'Adobe Lightroom', regex: /adobe\s*lightroom|\blightroom\b/i },
  { label: 'GIMP', regex: /\bgimp\b/i },
  { label: 'Affinity Photo', regex: /affinity\s*photo/i },
  { label: 'Snapseed', regex: /\bsnapseed\b/i },
  { label: 'Photopea', regex: /\bphotopea\b/i },
  { label: 'Pixelmator', regex: /\bpixelmator\b/i },
  { label: 'Canva', regex: /\bcanva\b/i },
  { label: 'PicsArt', regex: /\bpicsart\b/i },
  { label: 'Facetune', regex: /\bfacetune\b/i },
  { label: 'Paint.NET', regex: /paint\.net/i },
];

const DRAWING_SOFTWARE_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'Procreate', regex: /\bprocreate\b/i },
  { label: 'Clip Studio Paint', regex: /clip\s*studio/i },
  { label: 'Krita', regex: /\bkrita\b/i },
  { label: 'Adobe Illustrator', regex: /adobe\s*illustrator/i },
  { label: 'Inkscape', regex: /\binkscape\b/i },
  { label: 'ibisPaint', regex: /\bibispaint\b/i },
  { label: 'MediBang Paint', regex: /\bmedibang\b/i },
  { label: 'Aseprite', regex: /\baseprite\b/i },
  { label: 'Corel Painter', regex: /corel\s*painter/i },
  { label: 'Figma', regex: /\bfigma\b/i },
];

const EDIT_HISTORY_REGEX =
  /xmpMM:History|stEvt:action|photoshop:History|photoshop:DocumentAncestors/i;

function detectFormat(bytes: Uint8Array, mimeType: string): string {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return 'JPEG';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'PNG';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'WebP';
  }
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46
  ) {
    return 'GIF';
  }

  return mimeType ? mimeType.replace(/^image\//, '').toUpperCase() : 'UNKNOWN';
}

function readAsciiString(
  bytes: Uint8Array,
  offset: number,
  length: number,
): string {
  const end = Math.min(bytes.length, offset + length);
  let out = '';
  for (let i = offset; i < end; i++) {
    const c = bytes[i];
    if (c === 0) break;
    if (c >= 32 && c <= 126) {
      out += String.fromCharCode(c);
    }
  }
  return out.trim();
}

function parseJpegExif(bytes: Uint8Array): {
  hasExif: boolean;
  cameraMake?: string;
  cameraModel?: string;
  software?: string;
} {
  if (bytes.length < 16 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return { hasExif: false };
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 2;

  while (offset + 4 < bytes.length) {
    if (bytes[offset] !== 0xff) break;
    const marker = bytes[offset + 1];
    // Start of Scan (SOS) or End of Image (EOI)
    if (marker === 0xda || marker === 0xd9) break;

    const segmentLength = view.getUint16(offset + 2, false);
    if (segmentLength < 2 || offset + 2 + segmentLength > bytes.length) break;

    // APP1 marker (0xE1) starting with "Exif\0\0"
    if (
      marker === 0xe1 &&
      offset + 10 <= bytes.length &&
      readAsciiString(bytes, offset + 4, 4) === 'Exif'
    ) {
      const tiffStart = offset + 10;
      if (tiffStart + 8 > bytes.length) {
        return { hasExif: true };
      }

      const byteOrder = readAsciiString(bytes, tiffStart, 2);
      const littleEndian = byteOrder === 'II';
      if (!littleEndian && byteOrder !== 'MM') {
        return { hasExif: true };
      }

      const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);
      const ifdStart = tiffStart + firstIfdOffset;
      if (ifdStart + 2 > bytes.length) {
        return { hasExif: true };
      }

      const entryCount = view.getUint16(ifdStart, littleEndian);
      let cameraMake: string | undefined;
      let cameraModel: string | undefined;
      let software: string | undefined;

      for (let i = 0; i < entryCount; i++) {
        const entryOffset = ifdStart + 2 + i * 12;
        if (entryOffset + 12 > bytes.length) break;

        const tag = view.getUint16(entryOffset, littleEndian);
        const type = view.getUint16(entryOffset + 2, littleEndian);
        const count = view.getUint32(entryOffset + 4, littleEndian);

        // ASCII type = 2
        if (type !== 2 || count === 0 || count > 256) continue;

        const valueOffset =
          count <= 4
            ? entryOffset + 8
            : tiffStart + view.getUint32(entryOffset + 8, littleEndian);

        if (valueOffset < 0 || valueOffset >= bytes.length) continue;
        const value = readAsciiString(bytes, valueOffset, count);
        if (!value) continue;

        if (tag === 0x010f) cameraMake = value;
        else if (tag === 0x0110) cameraModel = value;
        else if (tag === 0x0131) software = value;
      }

      return { hasExif: true, cameraMake, cameraModel, software };
    }

    offset += 2 + segmentLength;
  }

  return { hasExif: false };
}

function extractPrintableMetadataText(bytes: Uint8Array): string {
  // Scan header/metadata regions (first 256 KB + last 64 KB) for ASCII/UTF-8 metadata strings
  const headSlice = bytes.subarray(0, Math.min(bytes.length, 262_144));
  const tailStart = Math.max(headSlice.length, bytes.length - 65_536);
  const tailSlice = bytes.subarray(tailStart);

  const decoder = new TextDecoder('latin1');
  return `${decoder.decode(headSlice)}\n${decoder.decode(tailSlice)}`;
}

export function inspectImageMetadata(
  buffer: ArrayBuffer,
  info: {
    mimeType: string;
    fileSizeBytes: number;
    originalWidth: number;
    originalHeight: number;
  },
): MetadataFindings {
  const bytes = new Uint8Array(buffer);
  const format = detectFormat(bytes, info.mimeType);
  const exif = format === 'JPEG' ? parseJpegExif(bytes) : { hasExif: false };
  const rawText = extractPrintableMetadataText(bytes);

  const hasExif = exif.hasExif || /\bExif\0\0/.test(rawText);
  const hasC2pa = C2PA_REGEX.test(rawText);

  const aiGeneratorHints: string[] = [];
  const editingSoftwareHints: string[] = [];
  const drawingSoftwareHints: string[] = [];
  const searchCorpus = [exif.software ?? '', rawText].join('\n');

  for (const sig of AI_SIGNATURE_PATTERNS) {
    if (sig.regex.test(searchCorpus)) {
      aiGeneratorHints.push(sig.label);
    }
  }

  for (const sig of EDITING_SOFTWARE_PATTERNS) {
    if (sig.regex.test(searchCorpus)) {
      editingSoftwareHints.push(sig.label);
    }
  }

  for (const sig of DRAWING_SOFTWARE_PATTERNS) {
    if (sig.regex.test(searchCorpus)) {
      drawingSoftwareHints.push(sig.label);
    }
  }

  const hasEditHistory = EDIT_HISTORY_REGEX.test(rawText);

  return {
    format,
    fileSizeBytes: info.fileSizeBytes,
    originalWidth: info.originalWidth,
    originalHeight: info.originalHeight,
    hasExif,
    hasC2pa,
    ...(exif.cameraMake ? { cameraMake: exif.cameraMake } : {}),
    ...(exif.cameraModel ? { cameraModel: exif.cameraModel } : {}),
    ...(exif.software ? { software: exif.software } : {}),
    aiGeneratorHints,
    editingSoftwareHints,
    drawingSoftwareHints,
    hasEditHistory,
  };
}
