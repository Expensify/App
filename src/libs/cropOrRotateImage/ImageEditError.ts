/** An edit the size guard refused. Its reason reaches the logs, which leave out error messages because native ones can include file paths. */
import type {ReceiptImageEditFailureReason} from '@libs/telemetry/ReceiptObservability';

class ImageEditError extends Error {
    readonly reason: ReceiptImageEditFailureReason;

    constructor(message: string, reason: ReceiptImageEditFailureReason) {
        super(message);
        this.name = 'ImageEditError';
        this.reason = reason;
    }
}

export default ImageEditError;
