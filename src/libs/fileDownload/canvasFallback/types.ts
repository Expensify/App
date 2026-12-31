/**
 * Converts HEIC to JPEG with the browser's own decoder. Rejects in browsers that can't decode HEIC.
 * By default the photo is made smaller, so it fits the canvas limit of older mobile browsers.
 */
type CanvasFallback = (blob: Blob, fileName: string, shouldReduceSize?: boolean) => Promise<File>;

export default CanvasFallback;
