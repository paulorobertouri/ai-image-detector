import { describe, expect, it } from 'vitest';

import { inspectImageMetadata } from '@/features/detection/metadataInspector';

function makeBufferFromBytesAndText(
  prefix: number[],
  text: string,
): ArrayBuffer {
  const encoded = new TextEncoder().encode(text);
  const combined = new Uint8Array(prefix.length + encoded.length);
  combined.set(prefix, 0);
  combined.set(encoded, prefix.length);
  return combined.buffer;
}

describe('inspectImageMetadata', () => {
  it('detects PNG container, C2PA marker, and Stable Diffusion / ComfyUI hints', () => {
    const pngMagic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    const buffer = makeBufferFromBytesAndText(
      pngMagic,
      'tEXtparameters: Stable Diffusion XL c2pa.actions trainedAlgorithmicMedia ComfyUI',
    );

    const findings = inspectImageMetadata(buffer, {
      mimeType: 'image/png',
      fileSizeBytes: buffer.byteLength,
      originalWidth: 1024,
      originalHeight: 1024,
    });

    expect(findings.format).toBe('PNG');
    expect(findings.hasC2pa).toBe(true);
    expect(findings.aiGeneratorHints).toContain('Stable Diffusion');
    expect(findings.aiGeneratorHints).toContain('ComfyUI');
    expect(findings.aiGeneratorHints).toContain(
      'IPTC Trained Algorithmic Media',
    );
  });

  it('detects WebP and GIF formats from magic bytes', () => {
    const webpBuf = makeBufferFromBytesAndText(
      [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50],
      '',
    );
    const gifBuf = makeBufferFromBytesAndText(
      [0x47, 0x49, 0x46, 0x38, 0x39, 0x61],
      '',
    );

    expect(
      inspectImageMetadata(webpBuf, {
        mimeType: 'image/webp',
        fileSizeBytes: webpBuf.byteLength,
        originalWidth: 512,
        originalHeight: 512,
      }).format,
    ).toBe('WebP');

    expect(
      inspectImageMetadata(gifBuf, {
        mimeType: 'image/gif',
        fileSizeBytes: gifBuf.byteLength,
        originalWidth: 100,
        originalHeight: 100,
      }).format,
    ).toBe('GIF');
  });

  it('parses JPEG EXIF Make, Model, and Software tags', () => {
    // Minimal synthetic JPEG with APP1 Exif header + little-endian TIFF IFD0 (Make="Canon")
    const buf = new Uint8Array(64);
    const view = new DataView(buf.buffer);
    // SOI
    buf[0] = 0xff;
    buf[1] = 0xd8;
    // APP1 marker + length (56 bytes)
    buf[2] = 0xff;
    buf[3] = 0xe1;
    view.setUint16(4, 56, false);
    // "Exif\0\0"
    buf.set([0x45, 0x78, 0x69, 0x66, 0x00, 0x00], 6);
    // TIFF header at offset 12: "II", 42, IFD0 offset = 8
    const tiff = 12;
    buf[tiff] = 0x49;
    buf[tiff + 1] = 0x49;
    view.setUint16(tiff + 2, 42, true);
    view.setUint32(tiff + 4, 8, true);
    // IFD0 at offset 20: 1 entry (Make = 0x010f, ASCII=2, count=6, offset=26)
    const ifd = tiff + 8;
    view.setUint16(ifd, 1, true);
    view.setUint16(ifd + 2, 0x010f, true);
    view.setUint16(ifd + 4, 2, true);
    view.setUint32(ifd + 6, 6, true);
    view.setUint32(ifd + 10, 26, true);
    // "Canon\0" at tiff + 26 = 38
    buf.set([0x43, 0x61, 0x6e, 0x6f, 0x6e, 0x00], tiff + 26);

    const findings = inspectImageMetadata(buf.buffer, {
      mimeType: 'image/jpeg',
      fileSizeBytes: buf.byteLength,
      originalWidth: 4000,
      originalHeight: 3000,
    });

    expect(findings.format).toBe('JPEG');
    expect(findings.hasExif).toBe(true);
    expect(findings.cameraMake).toBe('Canon');
    expect(findings.aiGeneratorHints).toEqual([]);
    expect(findings.editingSoftwareHints).toEqual([]);
    expect(findings.drawingSoftwareHints).toEqual([]);
    expect(findings.hasEditHistory).toBe(false);
  });

  it('detects photo editing software, XMP edit history, and illustration software hints', () => {
    const jpgMagic = [0xff, 0xd8, 0xff, 0xe1];
    const editedBuf = makeBufferFromBytesAndText(
      jpgMagic,
      'Adobe Photoshop 25.0 xmpMM:History stEvt:action saved GIMP',
    );
    const editedFindings = inspectImageMetadata(editedBuf, {
      mimeType: 'image/jpeg',
      fileSizeBytes: editedBuf.byteLength,
      originalWidth: 1200,
      originalHeight: 800,
    });
    expect(editedFindings.editingSoftwareHints).toContain('Adobe Photoshop');
    expect(editedFindings.editingSoftwareHints).toContain('GIMP');
    expect(editedFindings.hasEditHistory).toBe(true);

    const pngMagic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    const drawBuf = makeBufferFromBytesAndText(
      pngMagic,
      'Software: Procreate 5.3 Krita',
    );
    const drawFindings = inspectImageMetadata(drawBuf, {
      mimeType: 'image/png',
      fileSizeBytes: drawBuf.byteLength,
      originalWidth: 1000,
      originalHeight: 1000,
    });
    expect(drawFindings.drawingSoftwareHints).toContain('Procreate');
    expect(drawFindings.drawingSoftwareHints).toContain('Krita');
  });
});
