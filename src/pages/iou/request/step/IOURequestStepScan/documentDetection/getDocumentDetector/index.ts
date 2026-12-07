import type GetDocumentDetector from './types';

// The detector is a Nitro module, and those only exist on iOS and Android.
const getDocumentDetector: GetDocumentDetector = () => null;

export default getDocumentDetector;
