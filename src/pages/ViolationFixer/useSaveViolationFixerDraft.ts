/**
 * Saves a violation fixer card's draft when the user presses Next or swipes right. Marking the expense as cash, removing
 * its hold, dismissing its duplicates and picking a new distance rate go out first, then the field edits as one batched
 * write, then the reason comment.
 */
import useAncestors from '@hooks/useAncestors';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useLocalize from '@hooks/useLocalize';
import useMoneyRequestUpdateParams from '@hooks/useMoneyRequestUpdateParams';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import usePersonalPolicy from '@hooks/usePersonalPolicy';

import {updateMultipleMoneyRequests} from '@libs/actions/IOU/BulkEdit';
import {getUnheldReportTotals, unholdRequest} from '@libs/actions/IOU/Hold';
import {setLastSelectedDistanceRate} from '@libs/actions/IOU/MoneyRequest';
import {getUpdatedMoneyRequestReportData} from '@libs/actions/IOU/MoneyRequestBuilder';
import {getDistanceRateTransactionChanges, updateMoneyRequestDistanceRate, updateMoneyRequestTaxRate} from '@libs/actions/IOU/UpdateMoneyRequest';
import {addComment} from '@libs/actions/Report';
import {dismissDuplicateTransactionViolation, markAsCash} from '@libs/actions/Transaction';
import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import {isValidMoneyRequestAmount} from '@libs/MoneyRequestUtils';
import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import {getAllPersonalDetails} from '@libs/PersonalDetailsStore';
import {isTaxTrackingEnabled} from '@libs/PolicyUtils';
import {isExpenseReport, isIOUReport} from '@libs/ReportUtils';
import StringUtils from '@libs/StringUtils';
import {getCurrency, getDistanceRateTaxUpdates, getUpdatedTransaction, isOnHold} from '@libs/TransactionUtils';
import {removeStaleDistanceViolations} from '@libs/Violations/ViolationsUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction, Transaction, TransactionViolations} from '@src/types/onyx';
import type {Attendee} from '@src/types/onyx/IOU';
import type {TransactionChanges} from '@src/types/onyx/Transaction';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {loginSelector} from '@selectors/PersonalDetails';
import {getUnixTime} from 'date-fns';
import Onyx from 'react-native-onyx';

type ViolationFixerDraft = {
    /** New amount in the backend's units, with the sign the card shows: negative for a refund */
    amount?: number;

    /** New currency, saved together with `amount` */
    currency?: string;

    category?: string;

    /** Tag picked for each tag list, keyed by the list's index */
    tagChanges?: Record<string, string>;
    taxCode?: string;

    /** Rate picked for a distance expense whose rate the workspace no longer allows. The amount and tax follow from it. */
    customUnitRateID?: string;

    /** New description */
    comment?: string;

    /** New date, as YYYY-MM-DD */
    created?: string;
    attendees?: Attendee[];

    /** Explanation posted as a comment, for a limit the user chose not to fix */
    reason?: string;
    shouldKeepAllDuplicates?: boolean;
    shouldMarkAsCash?: boolean;
    shouldRemoveHold?: boolean;
};

type SaveViolationFixerDraftParams = {
    transaction: OnyxEntry<Transaction>;

    /** The expense report the transaction is on */
    expenseReport: OnyxEntry<Report>;

    /** The expense's transaction thread, which takes the reason comment */
    transactionThreadReport: OnyxEntry<Report>;

    /** The expense report's action for the expense, which a thread created on save hangs off */
    iouAction: OnyxEntry<ReportAction>;

    /** Other expenses the duplicate violation points at, dismissed together with this one */
    duplicateTransactionIDs: string[];

    /** Gives the expense thread's ID, creating the thread when the expense has none, for the writes that go to it */
    ensureTransactionThreadReportID: () => string | undefined;
};

/** The new description as the description form saves it: without invisible characters, and trimmed */
function getDraftDescription(draft: ViolationFixerDraft): string | undefined {
    return draft.comment === undefined ? undefined : StringUtils.removeInvisibleCharacters(draft.comment).trim();
}

/** Whether the draft's amount is one the expense's amount field would save, which checks it as that field does */
function isDraftAmountValid(draft: ViolationFixerDraft, expenseReport: OnyxEntry<Report>): boolean {
    return draft.amount === undefined || isValidMoneyRequestAmount(draft.amount, CONST.IOU.TYPE.SUBMIT, isExpenseReport(expenseReport), isIOUReport(expenseReport));
}

function getTransactionChanges(draft: ViolationFixerDraft, transaction: Transaction): TransactionChanges {
    const changes: TransactionChanges = {};
    if (draft.amount !== undefined) {
        changes.amount = draft.amount;
        changes.currency = draft.currency ?? getCurrency(transaction);
    }
    if (draft.category !== undefined) {
        changes.category = draft.category;
    }
    const description = getDraftDescription(draft);
    if (description) {
        changes.comment = description;
    }
    if (draft.created) {
        changes.created = draft.created;
    }
    if (draft.taxCode) {
        changes.taxCode = draft.taxCode;
    }
    if (draft.attendees && draft.attendees.length > 0) {
        changes.attendees = draft.attendees;
    }
    return changes;
}

/**
 * The expense's thread when it isn't loaded yet, with the fields an optimistic thread gets, for the updates that write
 * to it. It hangs off the expense's action on the expense report.
 */
function buildThreadReportStub(reportID: string, expenseReport: OnyxEntry<Report>, iouAction: OnyxEntry<ReportAction>): Report {
    return {
        reportID,
        parentReportID: expenseReport?.reportID,
        parentReportActionID: iouAction?.reportActionID,
        chatReportID: expenseReport?.reportID,
        policyID: expenseReport?.policyID,
        type: CONST.REPORT.TYPE.CHAT,
    };
}

/** Whether the draft holds anything Next would save */
function hasDraftChanges(draft: ViolationFixerDraft, transaction: OnyxEntry<Transaction>): boolean {
    if (!transaction) {
        return false;
    }
    return (
        Object.keys(getTransactionChanges(draft, transaction)).length > 0 ||
        Object.keys(draft.tagChanges ?? {}).length > 0 ||
        !!draft.reason?.trim() ||
        !!draft.shouldKeepAllDuplicates ||
        !!draft.shouldMarkAsCash ||
        !!draft.shouldRemoveHold ||
        // A picked rate is saved by its own update, which the bulk update can't make.
        !!draft.customUnitRateID ||
        // A deleted tax is saved by its own update, so getTransactionChanges leaves the empty tax code out.
        draft.taxCode === ''
    );
}

function useSaveViolationFixerDraft({
    transaction,
    expenseReport,
    transactionThreadReport,
    iouAction,
    duplicateTransactionIDs,
    ensureTransactionThreadReportID,
}: SaveViolationFixerDraftParams) {
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const personalPolicy = usePersonalPolicy();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const {readSaveOnlyParams, ...taxUpdateParams} = useMoneyRequestUpdateParams(transaction?.transactionID, transactionThreadReport);
    const expenseReportOwnerLogin = usePersonalDetail(expenseReport?.ownerAccountID, loginSelector)[0];
    // Without a loaded thread these are the expense report's ancestors, and the thread adds the expense report below them.
    const commentAncestors = useAncestors(transactionThreadReport ?? expenseReport);

    const saveDraft = async (draft: ViolationFixerDraft) => {
        if (!transaction) {
            return;
        }
        const {transactionID} = transaction;
        const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${expenseReport?.policyID}` as const;
        const [
            reports,
            transactions,
            reportActions,
            policyCategories,
            policyTags,
            policyTagsLoadingStates,
            violations,
            reportNameValuePairs,
            policies,
            rules,
            introSelected,
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the fixer is an RHP screen opened from Home, never inside a SearchScopeProvider, so its cards show live data
        ] = await Onyx.multiGet([
            ONYXKEYS.COLLECTION.REPORT,
            ONYXKEYS.COLLECTION.TRANSACTION,
            ONYXKEYS.COLLECTION.REPORT_ACTIONS,
            ONYXKEYS.COLLECTION.POLICY_CATEGORIES,
            ONYXKEYS.COLLECTION.POLICY_TAGS,
            ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_TAGS_LOADING_STATE,
            ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS,
            ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
            ONYXKEYS.COLLECTION.POLICY,
            ONYXKEYS.COLLECTION.RULE,
            ONYXKEYS.NVP_INTRO_SELECTED,
        ]);
        const policy = policies?.[policyKey];

        // Each call below writes the expense's whole violation list. Each one starts from the list the calls before it
        // leave, so a later write doesn't bring back a violation an earlier one removed.
        const pendingViolations: Record<string, TransactionViolations | undefined> = {...violations};
        const getPendingViolations = (id: string) => pendingViolations[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${id}`] ?? [];
        const removePendingViolation = (transactionIDs: string[], violationName: string) => {
            for (const id of transactionIDs) {
                pendingViolations[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${id}`] = getPendingViolations(id).filter((violation) => violation.name !== violationName);
            }
        };

        // The batched field edit writes the whole expense back, so it starts from the expense with the hold, tax and
        // dismissed duplicate changes below already applied. Otherwise it would put the old values back.
        const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}` as const;
        const pendingTransactions: OnyxCollection<Transaction> = {...transactions};
        let pendingTransaction: Transaction = {...(transactions?.[transactionKey] ?? transaction), comment: {...(transactions?.[transactionKey] ?? transaction).comment}};
        pendingTransactions[transactionKey] = pendingTransaction;
        // The batched field edit also writes the expense report back, so it starts from the report with the hold removal's
        // and the new rate's totals already applied.
        const expenseReportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseReport?.reportID}` as const;
        const pendingReports: OnyxCollection<Report> = {...reports};

        // Marking as cash, hold removal, tax deletion, a new rate and the reason comment are written to the expense's thread,
        // which may not be loaded or exist yet. It is looked up once, since each call for a missing thread creates one.
        const trimmedReason = draft.reason?.trim();
        const needsThread = !!draft.shouldMarkAsCash || !!draft.shouldRemoveHold || draft.taxCode === '' || !!draft.customUnitRateID || !!trimmedReason;
        const threadReportID = needsThread ? (transactionThreadReport?.reportID ?? ensureTransactionThreadReportID()) : undefined;

        const getThreadReport = async (reportID: string) =>
            transactionThreadReport ??
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the fixer is an RHP screen opened from Home, never inside a SearchScopeProvider, so its cards show live data
            (await Onyx.get(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)) ??
            buildThreadReportStub(reportID, expenseReport, iouAction);

        // A thread created just now isn't in the data read above, and the batched field edit would make another one.
        const createdThreadReportID = transactionThreadReport ? undefined : threadReportID;
        if (createdThreadReportID) {
            pendingTransaction.transactionThreadReportID = createdThreadReportID;
            const createdThreadReportKey = `${ONYXKEYS.COLLECTION.REPORT}${createdThreadReportID}` as const;
            pendingReports[createdThreadReportKey] = pendingReports[createdThreadReportKey] ?? (await getThreadReport(createdThreadReportID));
        }

        if (draft.shouldMarkAsCash && threadReportID) {
            markAsCash(transactionID, threadReportID, getPendingViolations(transactionID));
            removePendingViolation([transactionID], CONST.VIOLATIONS.RTER);
        }

        if (draft.shouldRemoveHold && threadReportID) {
            unholdRequest({
                transactionID,
                reportID: threadReportID,
                transactionReport: expenseReport,
                report: transactionThreadReport,
                transaction,
                policy,
                isOffline,
                currentUserLogin: currentUserPersonalDetails.login ?? '',
                currentUserAccountID: currentUserPersonalDetails.accountID,
                transactionViolations: getPendingViolations(transactionID),
                isTrackIntentUser: isTrackOnboardingChoice(introSelected?.choice),
                delegateAccountID,
                rules,
            });
            removePendingViolation([transactionID], CONST.VIOLATIONS.HOLD);
            if (pendingTransaction.comment) {
                delete pendingTransaction.comment.hold;
            }
            const unheldReportTotals = getUnheldReportTotals(expenseReport, transaction);
            const reportBeforeUnhold = pendingReports[expenseReportKey] ?? expenseReport;
            if (unheldReportTotals && reportBeforeUnhold) {
                pendingReports[expenseReportKey] = {...reportBeforeUnhold, ...unheldReportTotals};
            }
        }

        if (draft.shouldKeepAllDuplicates) {
            const transactionIDs = [transactionID, ...duplicateTransactionIDs];
            dismissDuplicateTransactionViolation({
                transactionIDs,
                dismissedPersonalDetails: currentUserPersonalDetails,
                expenseReport,
                policy,
                isASAPSubmitBetaEnabled: isBetaEnabled(CONST.BETAS.ASAP_SUBMIT),
                allTransactions: transactions,
                rules,
                currentTransactionViolations: transactionIDs.map((id) => ({
                    transactionID: id,
                    violations: getPendingViolations(id),
                })),
                isTrackIntentUser: isTrackOnboardingChoice(introSelected?.choice),
                personalDetailsByLogins: getPersonalDetailsByLogin(),
            });
            removePendingViolation(transactionIDs, CONST.VIOLATIONS.DUPLICATED_TRANSACTION);
            pendingTransaction.comment = {
                ...pendingTransaction.comment,
                dismissedViolations: {
                    ...pendingTransaction.comment?.dismissedViolations,
                    [CONST.VIOLATIONS.DUPLICATED_TRANSACTION]: {
                        ...pendingTransaction.comment?.dismissedViolations?.[CONST.VIOLATIONS.DUPLICATED_TRANSACTION],
                        [currentUserPersonalDetails.login ?? '']: getUnixTime(new Date()),
                    },
                },
            };
        }

        // Deleting the tax, which the bulk update can't do, goes through the same update the full expense uses for it.
        // The policy and the expense report come from the card, so the update has them even when the thread isn't loaded.
        if (draft.taxCode === '' && threadReportID) {
            const threadReport = await getThreadReport(threadReportID);
            updateMoneyRequestTaxRate({
                ...taxUpdateParams,
                ...(await readSaveOnlyParams(expenseReport?.policyID)),
                reportPolicyTags: policyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${expenseReport?.policyID}`],
                parentReportNameValuePairs: reportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${expenseReport?.reportID}`],
                transactionThreadReport: threadReport,
                parentReport: pendingReports[expenseReportKey] ?? expenseReport,
                iouReportOwnerLogin: expenseReportOwnerLogin,
                policy,
                transactionID,
                // The update writes the whole expense back, so it starts from the expense with the hold removal and the
                // dismissed duplicates already applied.
                transaction: pendingTransaction,
                taxCode: '',
                taxValue: '',
                taxAmount: 0,
                violations: getPendingViolations(transactionID),
            });
            removePendingViolation([transactionID], CONST.VIOLATIONS.TAX_OUT_OF_POLICY);
            pendingTransaction.taxCode = '';
            pendingTransaction.taxAmount = 0;
            pendingTransaction.taxValue = '';
        }

        // A new rate, which the bulk update can't make, goes through the same update the full expense's rate selector
        // uses. The new rate also sets the amount, and the tax when the workspace tracks it on distance expenses. A tax the
        // user picked or deleted on the card wins over the rate's default tax.
        const rateID = draft.customUnitRateID;
        if (rateID && threadReportID) {
            const threadReport = await getThreadReport(threadReportID);
            const rateUnit = DistanceRequestUtils.getDistanceUnit(pendingTransaction, DistanceRequestUtils.getRateByCustomUnitRateID({customUnitRateID: rateID, policy}));
            const taxUpdates =
                draft.taxCode === undefined && isTaxTrackingEnabled(true, policy, true)
                    ? getDistanceRateTaxUpdates(policy, pendingTransaction, rateID, rules, getCurrencyDecimals, rateUnit, draft.category)
                    : undefined;
            setLastSelectedDistanceRate(policy, rateID);
            updateMoneyRequestDistanceRate({
                ...taxUpdateParams,
                ...(await readSaveOnlyParams(expenseReport?.policyID)),
                reportPolicyTags: policyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${expenseReport?.policyID}`],
                parentReportNameValuePairs: reportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${expenseReport?.reportID}`],
                transactionThreadReport: threadReport,
                parentReport: pendingReports[expenseReportKey] ?? expenseReport,
                iouReportOwnerLogin: expenseReportOwnerLogin,
                policy,
                transaction: pendingTransaction,
                rateID,
                updatedTaxAmount: taxUpdates?.taxAmount,
                updatedTaxCode: taxUpdates?.taxCode,
                updatedTaxValue: taxUpdates?.taxValue,
                isOffline,
                currentTransactionViolations: getPendingViolations(transactionID),
                personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
                rules,
            });

            // The update drops the violations about the old rate's dates and the amount it gave, and the batched edit
            // below must not bring them back. Both updates check again whether the new rate is valid.
            pendingViolations[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`] = removeStaleDistanceViolations(getPendingViolations(transactionID), {
                hasModifiedRate: true,
                hasModifiedTrip: false,
            });

            // The same changes the update makes to the expense, so the batched edit below starts from them.
            const transactionBeforeRate = pendingTransaction;
            const rateTransactionChanges = getDistanceRateTransactionChanges({
                transaction: transactionBeforeRate,
                rateID,
                policy,
                updatedTaxAmount: taxUpdates?.taxAmount,
                updatedTaxCode: taxUpdates?.taxCode,
                updatedTaxValue: taxUpdates?.taxValue,
            });
            pendingTransaction = getUpdatedTransaction({
                translate,
                transaction: transactionBeforeRate,
                transactionChanges: rateTransactionChanges,
                isFromExpenseReport: isExpenseReport(expenseReport),
                policy,
                policies,
                personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
                getCurrencySymbol,
                getCurrencyDecimals,
                rules,
            });
            pendingTransactions[transactionKey] = pendingTransaction;

            const {updatedMoneyRequestReport, isTotalIndeterminate} = getUpdatedMoneyRequestReportData(
                pendingReports[expenseReportKey] ?? expenseReport,
                pendingTransaction,
                transactionBeforeRate,
                isOnHold(transactionBeforeRate),
                policy,
                getCurrencyDecimals,
                undefined,
                rateTransactionChanges,
                undefined,
                reportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${expenseReport?.reportID}`],
            );
            if (updatedMoneyRequestReport) {
                pendingReports[expenseReportKey] = isTotalIndeterminate
                    ? {...updatedMoneyRequestReport, pendingFields: {...updatedMoneyRequestReport.pendingFields, total: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}
                    : updatedMoneyRequestReport;
            }
        }

        // The currency an amount edit keeps is the one the new rate gave, if any.
        const changes = getTransactionChanges(draft, pendingTransaction);
        const hasTagChanges = !!draft.tagChanges && Object.keys(draft.tagChanges).length > 0;
        if (Object.keys(changes).length > 0 || hasTagChanges) {
            updateMultipleMoneyRequests({
                translate,
                transactionIDs: [transactionID],
                changes,
                bulkEditTagChanges: draft.tagChanges,
                policy,
                reports: pendingReports,
                transactions: pendingTransactions,
                reportActions,
                policyCategories,
                policyTags,
                policyTagsLoadingStates,
                violations: pendingViolations,
                reportNameValuePairs,
                allPolicies: policies,
                currentUserAccountID: currentUserPersonalDetails.accountID,
                delegateAccountID,
                personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
                personalDetailsList: getAllPersonalDetails(),
                getCurrencyDecimals,
                getCurrencySymbol,
                rules,
                isVendorMatchingBetaEnabled: isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING),
            });
        }

        // The reason goes to the expense's thread, as a comment on the full expense does. The expense report only takes it
        // when no thread could be made.
        const commentReport = threadReportID
            ? (transactionThreadReport ?? pendingReports[`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`] ?? (await getThreadReport(threadReportID)))
            : expenseReport;
        const ancestors =
            threadReportID && !transactionThreadReport && expenseReport && iouAction
                ? [...commentAncestors, {report: expenseReport, reportAction: iouAction, shouldDisplayNewMarker: false}]
                : commentAncestors;
        if (trimmedReason && commentReport?.reportID) {
            addComment({
                report: commentReport,
                notifyReportID: commentReport.reportID,
                ancestors,
                text: trimmedReason,
                timezoneParam: currentUserPersonalDetails.timezone ?? CONST.DEFAULT_TIME_ZONE,
                currentUserAccountID: currentUserPersonalDetails.accountID,
                shouldPlaySound: false,
                delegateAccountID,
                conciergeReportID,
            });
        }
    };

    return saveDraft;
}

export default useSaveViolationFixerDraft;
export {getDraftDescription, getTransactionChanges, hasDraftChanges, isDraftAmountValid};
export type {ViolationFixerDraft};
