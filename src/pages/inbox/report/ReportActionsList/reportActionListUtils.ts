/** Stable row keys let LegendList recycle report actions without remounting them. */
import CONST from '@src/CONST';
import type * as OnyxTypes from '@src/types/onyx';

/**
 * Create a unique key for each action in the list.
 * We use the reportActionID that is a string representation of a random 64-bit int, which should be
 * random enough to avoid collisions
 */
function getReportActionKey(item: OnyxTypes.ReportAction): string {
    // A report has exactly one CREATED action. Using a stable key lets the list recycle the same cell
    // when the optimistic CREATED is swapped for the server one, avoiding a remount-induced scroll jump.
    if (item.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED) {
        return CONST.REPORT.ACTIONS.TYPE.CREATED;
    }
    return item.reportActionID;
}

// The migration to LegendList adds more list helpers to this file, so it keeps named exports.
// eslint-disable-next-line import/prefer-default-export
export {getReportActionKey};
