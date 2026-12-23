/** Reports whether the current user has bills or standalone received invoices, and whether any submitted bill awaits their approval, for Spend > Bills. */
import {isBillReport, isStandaloneReceivedInvoice} from '@libs/BillUtils';
import {isArchivedOrPendingDeletePolicy} from '@libs/PolicyUtils';
import {getInvoiceReceiverPolicyID, isInvoiceReport, isProcessingReport} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ObjectUtils from '@src/types/utils/ObjectUtils';

import type {OnyxStateView} from 'react-native-onyx';

import {useState} from 'react';

import useOnyxState from './useOnyxState';
import usePermissions from './usePermissions';

type BillSearchVisibility = {
    /** Whether the user has at least one bill report or standalone received invoice, which shows the Bills section in Spend and FlatNav */
    hasBills: boolean;

    /** Whether the user has at least one bill report, which enables bill approval and policy bill payer eligibility */
    hasBillReports: boolean;

    /** Whether at least one submitted bill awaits the user's approval, which shows Needs approval outside a policy workflow */
    hasBillAwaitingApproval: boolean;

    /** Whether the user has received at least one standalone invoice without a linked bill, which shows Ready to pay */
    hasStandaloneInvoice: boolean;
};

const NO_BILLS: BillSearchVisibility = {hasBills: false, hasBillReports: false, hasBillAwaitingApproval: false, hasStandaloneInvoice: false};

// The bills are the user's own, so the Search screen must not swap in its snapshot.
const LIVE_DATA_OPTIONS = {shouldUseLiveData: true};

const getNoBills = (): BillSearchVisibility => NO_BILLS;

/**
 * Returns whether the user has bills or standalone received invoices, and whether any submitted bill awaits their approval.
 * Reads only the session, reports, and the policy or report NVP of relevant bill or invoice reports, so transaction writes do not rerun it.
 */
function getBillSearchVisibility(state: OnyxStateView): BillSearchVisibility {
    const accountID = state[ONYXKEYS.SESSION]?.accountID ?? CONST.DEFAULT_NUMBER_ID;
    const reports = state[ONYXKEYS.COLLECTION.REPORT];
    let hasBillReports = false;
    let hasBillAwaitingApproval = false;
    let hasStandaloneInvoice = false;

    for (const report of Object.values(reports ?? {})) {
        if (!report) {
            continue;
        }
        if (isBillReport(report)) {
            hasBillReports = true;

            if (!hasBillAwaitingApproval && accountID !== CONST.DEFAULT_NUMBER_ID && report.managerID === accountID && isProcessingReport(report)) {
                const policy = state[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`];
                const isApprovalEnabled = !!policy?.approvalMode && policy.approvalMode !== CONST.POLICY.APPROVAL_MODE.OPTIONAL;
                if (!isArchivedOrPendingDeletePolicy(policy) && isApprovalEnabled) {
                    hasBillAwaitingApproval = true;
                }
            }
        } else if (!hasStandaloneInvoice && isInvoiceReport(report) && !report.isHiddenForBillReceiver) {
            if (report.isBillPayReport !== undefined) {
                hasStandaloneInvoice = report.isBillPayReport;
            } else {
                const invoiceRoomID = report.chatReportID ?? report.parentReportID;
                const invoiceRoom = invoiceRoomID ? reports?.[`${ONYXKEYS.COLLECTION.REPORT}${invoiceRoomID}`] : undefined;
                const invoiceReceiverPolicyID = getInvoiceReceiverPolicyID(invoiceRoom);
                const invoiceReceiverPolicy = invoiceReceiverPolicyID ? state[`${ONYXKEYS.COLLECTION.POLICY}${invoiceReceiverPolicyID}`] : undefined;
                const invoiceReportNameValuePairs = state[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`];
                hasStandaloneInvoice = isStandaloneReceivedInvoice({
                    report,
                    currentUserAccountID: accountID,
                    chatReport: invoiceRoom,
                    invoiceReceiverPolicy,
                    invoiceReportNameValuePairs,
                });
            }
        }

        if (hasBillReports && hasBillAwaitingApproval && hasStandaloneInvoice) {
            break;
        }
    }

    const hasBills = hasBillReports || hasStandaloneInvoice;
    return hasBills ? {hasBills, hasBillReports, hasBillAwaitingApproval, hasStandaloneInvoice} : NO_BILLS;
}

/**
 * Returns Spend > Bills visibility flags for always mounted menus without reading transaction collections.
 *
 * When `shouldWatch` is false, it stops scanning the report collection on background report writes and keeps
 * the last computed result. Pass `shouldStayIdleWhileNotWatching: true` to stay idle from mount until watching starts.
 */
function useBillSearchVisibility(shouldWatch = true, shouldStayIdleWhileNotWatching = false): BillSearchVisibility {
    const {isBetaEnabled} = usePermissions();
    const isBillPayEnabled = isBetaEnabled(CONST.BETAS.NEW_DOT_BILL_PAY);
    const [frozen, setFrozen] = useState<BillSearchVisibility | null>(null);
    const isIdle = shouldStayIdleWhileNotWatching && !shouldWatch;
    const isFrozen = !shouldWatch && frozen !== null;
    // The scan runs inside useOnyxState rather than after an early return, so both idle and frozen states switch to getNoBills.
    const visibility = useOnyxState(isBillPayEnabled && !isIdle && !isFrozen ? getBillSearchVisibility : getNoBills, LIVE_DATA_OPTIONS);

    if (!isBillPayEnabled) {
        return NO_BILLS;
    }

    if (isIdle) {
        return frozen ?? NO_BILLS;
    }

    if (!shouldWatch && frozen !== null) {
        return frozen;
    }

    // Store the latest value so the hook can keep returning it after it unsubscribes while unfocused.
    const hasChanged = ObjectUtils.typedKeys(visibility).some((key) => frozen?.[key] !== visibility[key]);
    if (hasChanged) {
        setFrozen(visibility);
    }

    return visibility;
}

export default useBillSearchVisibility;
