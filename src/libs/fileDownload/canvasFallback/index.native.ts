import type CanvasFallback from './types';

const canvasFallback: CanvasFallback = () => Promise.reject(new Error('Canvas fallback not supported in this browser'));

export default canvasFallback;
