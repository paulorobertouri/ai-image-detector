import { useCallback, useEffect, useRef, useState } from 'react';

import { analyzeImage, loadImageData } from './imageAnalyzer';
import { inspectImageMetadata } from './metadataInspector';
import type {
  AiVisionOpinion,
  AnalysisHistoryItem,
  AnalysisResult,
} from './types';

const MAX_HISTORY_ITEMS = 6;

export type AnalysisState =
  | { status: 'idle' }
  | { status: 'loading' }
  | {
      status: 'done';
      id: string;
      filename: string;
      file: File;
      result: AnalysisResult;
      previewUrl: string;
      aiOpinion?: AiVisionOpinion;
    }
  | { status: 'error'; message: string };

export const useImageAnalysis = () => {
  const [state, setState] = useState<AnalysisState>({ status: 'idle' });
  const [history, setHistory] = useState<AnalysisHistoryItem[]>([]);
  const filesByIdRef = useRef<Map<string, File>>(new Map());
  const urlsRef = useRef<Set<string>>(new Set());
  const requestIdRef = useRef(0);

  useEffect(() => {
    const urls = urlsRef.current;
    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
      urls.clear();
    };
  }, []);

  const analyse = useCallback(async (file: File) => {
    const currentRequest = requestIdRef.current + 1;
    requestIdRef.current = currentRequest;
    setState({ status: 'loading' });

    try {
      const [loaded, buffer] = await Promise.all([
        loadImageData(file),
        file.arrayBuffer(),
      ]);

      if (requestIdRef.current !== currentRequest) {
        URL.revokeObjectURL(loaded.objectUrl);
        return;
      }

      urlsRef.current.add(loaded.objectUrl);

      const metadata = inspectImageMetadata(buffer, {
        mimeType: file.type,
        fileSizeBytes: file.size,
        originalWidth: loaded.originalWidth,
        originalHeight: loaded.originalHeight,
      });

      const result = analyzeImage(
        loaded.imageData,
        loaded.resavedImageData,
        metadata,
      );

      const id =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${currentRequest}`;

      filesByIdRef.current.set(id, file);

      const entry: AnalysisHistoryItem = {
        id,
        filename: file.name || 'pasted-image.png',
        previewUrl: loaded.objectUrl,
        verdict: result.verdict,
        aiLikelihood: result.aiLikelihood,
        analyzedAt: new Date().toISOString(),
        result,
      };

      setHistory(prev => {
        const next = [entry, ...prev];
        if (next.length > MAX_HISTORY_ITEMS) {
          const evicted = next.slice(MAX_HISTORY_ITEMS);
          for (const item of evicted) {
            filesByIdRef.current.delete(item.id);
            URL.revokeObjectURL(item.previewUrl);
            urlsRef.current.delete(item.previewUrl);
          }
          return next.slice(0, MAX_HISTORY_ITEMS);
        }
        return next;
      });

      setState({
        status: 'done',
        id,
        filename: entry.filename,
        file,
        result,
        previewUrl: loaded.objectUrl,
      });
    } catch (err) {
      if (requestIdRef.current !== currentRequest) return;
      const message =
        err instanceof Error ? err.message : 'Unknown error occurred';
      setState({ status: 'error', message });
    }
  }, []);

  const setAiOpinion = useCallback((opinion: AiVisionOpinion) => {
    setState(prev => {
      if (prev.status !== 'done') return prev;
      setHistory(items =>
        items.map(item =>
          item.id === prev.id ? { ...item, aiOpinion: opinion } : item,
        ),
      );
      return { ...prev, aiOpinion: opinion };
    });
  }, []);

  const selectHistoryItem = useCallback(
    (id: string) => {
      const entry = history.find(item => item.id === id);
      const file = filesByIdRef.current.get(id);
      if (!entry || !file) return;
      setState({
        status: 'done',
        id: entry.id,
        filename: entry.filename,
        file,
        result: entry.result,
        previewUrl: entry.previewUrl,
        aiOpinion: entry.aiOpinion,
      });
    },
    [history],
  );

  const reset = useCallback(() => {
    requestIdRef.current += 1;
    setState({ status: 'idle' });
  }, []);

  const clearHistory = useCallback(() => {
    for (const url of urlsRef.current) {
      URL.revokeObjectURL(url);
    }
    urlsRef.current.clear();
    filesByIdRef.current.clear();
    setHistory([]);
    setState({ status: 'idle' });
  }, []);

  return {
    state,
    history,
    analyse,
    setAiOpinion,
    selectHistoryItem,
    reset,
    clearHistory,
  };
};
