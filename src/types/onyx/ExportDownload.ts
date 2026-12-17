import type CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

/** Possible states of an export download */
type ExportDownloadState = ValueOf<typeof CONST.EXPORT_DOWNLOAD.STATE>;

/** Possible types of an export download */
type ExportDownloadType = ValueOf<typeof CONST.EXPORT_DOWNLOAD.TYPE>;

/** Reasons the backend gives for an export that failed */
type ExportDownloadFailureReason = ValueOf<typeof CONST.EXPORT_DOWNLOAD.FAILURE_REASON>;

/** Model of an export download entry */
type ExportDownload = {
    state: ExportDownloadState;

    /** Type of export (csv, pdf, receipts or aba), used to show the correct failure message */
    exportType?: ExportDownloadType;

    /** Why the export failed, used to show specific guidance instead of generic copy */
    failureReason?: ValueOf<typeof CONST.EXPORT_DOWNLOAD.FAILURE_REASON>;

    /** URL to download the exported file when state is ready */
    downloadURL?: string;

    /** Name of the exported file, used to build the secure download URL when state is ready (CSV exports) */
    fileName?: string;

    /** Number of reports included in the export (PDF exports only) */
    reportCount?: number;

    /** Number of reports that failed to export (PDF exports only) */
    failedReportCount?: number;

    /** Number of receipts included in the export (receipts exports only) */
    receiptCount?: number;

    /** Number of receipts that failed to export (receipts exports only) */
    failedReceiptCount?: number;

    /** Whether the export file should be sent from Concierge */
    shouldSendFromConcierge?: boolean;

    /** Whether the export was limited to the first 50,000 matching reports */
    truncated?: boolean;

    /** Reports left out of the file, keyed by why they were left out */
    skippedReportIDs?: Record<string, Array<string | number>>;

    /** The reason the export failed if it's a user-facing reason */
    failureReason?: ExportDownloadFailureReason;
};

export default ExportDownload;
