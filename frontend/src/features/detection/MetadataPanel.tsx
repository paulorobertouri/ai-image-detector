import { AlertTriangle, Camera, CheckCircle2, FileCode2 } from 'lucide-react';
import React from 'react';

import type { MetadataFindings } from './types';

interface MetadataPanelProps {
  metadata: MetadataFindings;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const MetadataPanel: React.FC<MetadataPanelProps> = ({ metadata }) => {
  return (
    <div className='rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900'>
      <h3 className='mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400'>
        <FileCode2 size={14} />
        Metadata &amp; Provenance
      </h3>

      <dl className='grid gap-2 text-xs'>
        <div className='flex items-center justify-between gap-2'>
          <dt className='text-slate-500 dark:text-slate-400'>
            Format &amp; size
          </dt>
          <dd className='font-mono font-semibold text-slate-800 dark:text-slate-200'>
            {metadata.format} · {formatBytes(metadata.fileSizeBytes)}
          </dd>
        </div>

        <div className='flex items-center justify-between gap-2'>
          <dt className='text-slate-500 dark:text-slate-400'>Original size</dt>
          <dd className='font-mono font-semibold text-slate-800 dark:text-slate-200'>
            {metadata.originalWidth}×{metadata.originalHeight}px
          </dd>
        </div>

        <div className='flex items-center justify-between gap-2'>
          <dt className='text-slate-500 dark:text-slate-400'>EXIF header</dt>
          <dd className='font-semibold'>
            {metadata.hasExif ? (
              <span className='inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400'>
                <CheckCircle2 size={13} /> Present
              </span>
            ) : (
              <span className='text-slate-500 dark:text-slate-400'>
                Not found
              </span>
            )}
          </dd>
        </div>

        <div className='flex items-center justify-between gap-2'>
          <dt className='text-slate-500 dark:text-slate-400'>
            C2PA credentials
          </dt>
          <dd className='font-semibold'>
            {metadata.hasC2pa ? (
              <span className='text-sky-700 dark:text-sky-400'>Detected</span>
            ) : (
              <span className='text-slate-500 dark:text-slate-400'>
                Not found
              </span>
            )}
          </dd>
        </div>

        {(metadata.cameraMake || metadata.cameraModel) && (
          <div className='flex items-center justify-between gap-2'>
            <dt className='inline-flex items-center gap-1 text-slate-500 dark:text-slate-400'>
              <Camera size={13} /> Camera
            </dt>
            <dd className='truncate font-semibold text-slate-800 dark:text-slate-200'>
              {[metadata.cameraMake, metadata.cameraModel]
                .filter(Boolean)
                .join(' ')}
            </dd>
          </div>
        )}

        {metadata.software && (
          <div className='flex items-center justify-between gap-2'>
            <dt className='text-slate-500 dark:text-slate-400'>Software</dt>
            <dd className='truncate font-semibold text-slate-800 dark:text-slate-200'>
              {metadata.software}
            </dd>
          </div>
        )}
      </dl>

      {metadata.aiGeneratorHints.length > 0 && (
        <div className='mt-3 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-2.5 text-xs text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300'>
          <AlertTriangle size={14} className='mt-0.5 shrink-0' />
          <div>
            <p className='font-bold'>AI Generator Signature Found</p>
            <p className='mt-0.5'>{metadata.aiGeneratorHints.join(', ')}</p>
          </div>
        </div>
      )}

      {((metadata.editingSoftwareHints &&
        metadata.editingSoftwareHints.length > 0) ||
        metadata.hasEditHistory) && (
        <div className='mt-3 flex items-start gap-2 rounded-xl border border-fuchsia-300 bg-fuchsia-50 p-2.5 text-xs text-fuchsia-900 dark:border-fuchsia-800 dark:bg-fuchsia-950/40 dark:text-fuchsia-200'>
          <AlertTriangle size={14} className='mt-0.5 shrink-0' />
          <div>
            <p className='font-bold'>Photo Editing Traces in Metadata</p>
            <p className='mt-0.5'>
              {[
                ...(metadata.editingSoftwareHints ?? []),
                ...(metadata.hasEditHistory ? ['XMP Edit History'] : []),
              ].join(', ')}
            </p>
          </div>
        </div>
      )}

      {metadata.drawingSoftwareHints &&
        metadata.drawingSoftwareHints.length > 0 && (
          <div className='mt-3 flex items-start gap-2 rounded-xl border border-indigo-300 bg-indigo-50 p-2.5 text-xs text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-200'>
            <FileCode2 size={14} className='mt-0.5 shrink-0' />
            <div>
              <p className='font-bold'>Illustration Software Signature</p>
              <p className='mt-0.5'>
                {metadata.drawingSoftwareHints.join(', ')}
              </p>
            </div>
          </div>
        )}
    </div>
  );
};
