/** A submission thread and its parent row both need the processor stored on the creation action. */
import useOnyx from '@hooks/useOnyx';

import {isBillPayHistoryAction} from '@libs/BillPayReportActionUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {getBillPayHistoryActorAccountIDSelector} from '@selectors/ReportAction';
import {isLinkedToBillSelector} from '@selectors/ReportNameValuePairs';

export default function useBillPayHistoryAvatar(action: OnyxEntry<ReportAction>, report: OnyxEntry<Report>) {
    const [isInvoiceLinkedToBill = false] = useOnyx(
        `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(report?.type === CONST.REPORT.TYPE.INVOICE ? report?.reportID : undefined)}`,
        {selector: isLinkedToBillSelector},
    );
    const isBillPayHistory = isBillPayHistoryAction(action, report, isInvoiceLinkedToBill);
    // The processor, or Concierge for email intake, once the bill's creation action has loaded.
    const [billActorAccountID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(isBillPayHistory ? report?.reportID : undefined)}`, {
        selector: getBillPayHistoryActorAccountIDSelector,
    });
    return {isBillPayHistory, isInvoiceLinkedToBill, billActorAccountID};
}
