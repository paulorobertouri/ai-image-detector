import { Upload } from 'lucide-react';
import React, { useCallback, useRef, useState } from 'react';

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_BYTES = 20 * 1024 * 1024; // 20 MB

interface ImageDropzoneProps {
  onFile: (file: File) => void;
  disabled?: boolean;
}

export const ImageDropzone: React.FC<ImageDropzoneProps> = ({
  onFile,
  disabled = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = useCallback(
    (file: File) => {
      if (!ACCEPTED.includes(file.type)) {
        setError('Unsupported format. Use JPG, PNG, WebP, or GIF.');
        return;
      }
      if (file.size > MAX_BYTES) {
        setError('File too large. Maximum size is 20 MB.');
        return;
      }
      setError(null);
      onFile(file);
    },
    [onFile],
  );

  const onDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setDragOver(false);
      if (disabled) return;
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [disabled, handleFile],
  );

  const onDragOver = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      if (!disabled) setDragOver(true);
    },
    [disabled],
  );

  const onDragLeave = useCallback(() => setDragOver(false), []);

  const onInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFile(file);
      // Reset so the same file can be selected again
      e.target.value = '';
    },
    [handleFile],
  );

  return (
    <div className='grid gap-2'>
      <div
        role='button'
        tabIndex={disabled ? -1 : 0}
        aria-label='Upload image for analysis'
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={e => {
          if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
            inputRef.current?.click();
          }
        }}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        className={[
          'flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-8 transition-colors',
          dragOver
            ? 'border-sky-400 bg-sky-50 dark:border-sky-500 dark:bg-sky-950/30'
            : 'border-slate-300 bg-slate-50 hover:border-sky-400 hover:bg-sky-50 dark:border-slate-600 dark:bg-slate-800/40 dark:hover:border-sky-500 dark:hover:bg-sky-950/20',
          disabled ? 'pointer-events-none opacity-50' : '',
        ].join(' ')}
      >
        <Upload
          size={32}
          className={
            dragOver ? 'text-sky-500' : 'text-slate-400 dark:text-slate-500'
          }
        />
        <div className='text-center'>
          <p className='font-semibold text-slate-700 dark:text-slate-200'>
            Drop an image or click to upload
          </p>
          <p className='mt-1 text-sm text-slate-500 dark:text-slate-400'>
            JPG, PNG, WebP · max 20 MB
          </p>
        </div>
      </div>

      {error && (
        <p role='alert' className='text-sm text-red-600 dark:text-red-400'>
          {error}
        </p>
      )}

      <input
        ref={inputRef}
        type='file'
        accept={ACCEPTED.join(',')}
        className='sr-only'
        onChange={onInputChange}
        aria-hidden='true'
        tabIndex={-1}
      />
    </div>
  );
};
