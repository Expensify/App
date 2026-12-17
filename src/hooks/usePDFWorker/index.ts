import type {UsePDFWorker} from './types';

// Native apps render PDFs without PDF.js, so there is no worker to load.
const usePDFWorker: UsePDFWorker = () => 'ready';

export default usePDFWorker;
