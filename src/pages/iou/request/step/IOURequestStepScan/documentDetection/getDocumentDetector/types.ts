import type {DocumentDetectorModule} from '@expensify/nitro-utils';

/** Returns the receipt detector, or null when the build has none. */
type GetDocumentDetector = () => DocumentDetectorModule | null;

export default GetDocumentDetector;
