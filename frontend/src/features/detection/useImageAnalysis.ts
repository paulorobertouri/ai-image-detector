import { useCallback, useRef, useState } from 'react';

import { analyzeImage, loadImageData } from './imageAnalyzer';
import type { AnalysisResult } from './types';

export type AnalysisState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; result: AnalysisResult; previewUrl: string }
  | { status: 'error'; message: string };

export const useImageAnalysis = () => {
  const [state, setState] = useState<AnalysisState>({ status: 'idle' });
  const prevUrlRef = useRef<string | null>(null);

  const analyse = useCallback(async (file: File) => {
    setState({ status: 'loading' });

    // Revoke previous object URL to avoid memory leaks
    if (prevUrlRef.current) {
      URL.revokeObjectURL(prevUrlRef.current);
      prevUrlRef.current = null;
    }

    try {
      const { imageData, resavedImageData, objectUrl } =
        await loadImageData(file);
      prevUrlRef.current = objectUrl;
      const result = analyzeImage(imageData, resavedImageData);
      setState({ status: 'done', result, previewUrl: objectUrl });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unknown error occurred';
      setState({ status: 'error', message });
    }
  }, []);

  const reset = useCallback(() => {
    if (prevUrlRef.current) {
      URL.revokeObjectURL(prevUrlRef.current);
      prevUrlRef.current = null;
    }
    setState({ status: 'idle' });
  }, []);

  return { state, analyse, reset };
};
