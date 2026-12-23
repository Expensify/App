/** Stand-in for usePDFWorker, whose download usePDFWorkerTest covers. Set the status with setMockPDFWorkerStatus. */
import type {PDFWorkerStatus} from '@hooks/usePDFWorker/types';

import {useEffect} from 'react';

let status: PDFWorkerStatus = 'ready';

function setMockPDFWorkerStatus(newStatus: PDFWorkerStatus) {
    status = newStatus;
}

function useMockPDFWorker(source: string, onLoadError?: () => void): PDFWorkerStatus {
    useEffect(() => {
        if (status !== 'failed') {
            return;
        }
        onLoadError?.();
        // eslint-disable-next-line react-hooks/exhaustive-deps -- Like the real hook, a failure is reported once per source, not again when only the callback changes
    }, [source]);
    return status;
}

export {setMockPDFWorkerStatus};
export default useMockPDFWorker;
