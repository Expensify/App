import getDocumentDetector from './getDocumentDetector';

function isDocumentDetectionSupported(): boolean {
    return getDocumentDetector() !== null;
}

export default isDocumentDetectionSupported;
