type PDFWorkerStatus = 'loading' | 'ready' | 'failed';

type UsePDFWorker = (source: string, onLoadError?: () => void) => PDFWorkerStatus;

export type {PDFWorkerStatus, UsePDFWorker};
