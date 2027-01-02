/**
 * Signals unfocused Bills visibility watchers when an Onyx update batch writes a bill or invoice report,
 * so the FlatNav Bills row appears when the first bill arrives without scanning all reports on unrelated writes.
 */
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

let writeID = 0;

function isBillOrInvoiceReportValue(value: unknown): boolean {
    if (typeof value !== 'object' || value === null) {
        return false;
    }

    const type = 'type' in value ? value.type : undefined;
    const isBillPayReport = 'isBillPayReport' in value ? value.isBillPayReport : undefined;
    return type === CONST.REPORT.TYPE.BILL || type === CONST.REPORT.TYPE.INVOICE || isBillPayReport === true;
}

/** Returns whether any update in the batch writes a bill or invoice report. */
function hasBillOrInvoiceReportUpdate(updates: ReadonlyArray<{key: string; value?: unknown}> | undefined): boolean {
    for (const update of updates ?? []) {
        if (!update.key.startsWith(ONYXKEYS.COLLECTION.REPORT)) {
            continue;
        }

        // A collection update holds its members under their own keys.
        if (update.key === ONYXKEYS.COLLECTION.REPORT) {
            if (typeof update.value === 'object' && update.value !== null && Object.values(update.value).some(isBillOrInvoiceReportValue)) {
                return true;
            }
            continue;
        }

        if (isBillOrInvoiceReportValue(update.value)) {
            return true;
        }
    }

    return false;
}

/** Increments the bill report write signal when the batch contains a bill or invoice report update. */
function notifyBillReportWrites(updates: ReadonlyArray<{key: string; value?: unknown}> | undefined) {
    if (!hasBillOrInvoiceReportUpdate(updates)) {
        return;
    }

    writeID += 1;
    Onyx.set(ONYXKEYS.RAM_ONLY_BILL_REPORT_WRITE_ID, writeID);
}

export default notifyBillReportWrites;
export {hasBillOrInvoiceReportUpdate};
