/**
 * Saves a violation fixer card's draft when the user presses Next or swipes right. Marking the expense as cash, removing
 * its hold and dismissing its duplicates go out first, then the field edits as one batched write, then the reason comment.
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
import {unholdRequest} from '@libs/actions/IOU/Hold';
import {updateMoneyRequestTaxRate} from '@libs/actions/IOU/UpdateMoneyRequest';
import {addComment} from '@libs/actions/Report';
import {dismissDuplicateTransactionViolation, markAsCash} from '@libs/actions/Transaction';
import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import {getAllPersonalDetails} from '@libs/PersonalDetailsStore';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction, TransactionViolations} from '@src/types/onyx';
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

    /** The expense's transaction thread, which takes the reason comment. The expense report takes it when there is no thread yet. */
    transactionThreadReport: OnyxEntry<Report>;

    /** Other expenses the duplicate violation points at, dismissed together with this one */
    duplicateTransactionIDs: string[];

    /** Gives the expense thread's ID, creating the thread when the expense has none, for the writes that go to it */
    ensureTransactionThreadReportID: () => string | undefined;
};

function getTransactionChanges(draft: ViolationFixerDraft, transaction: Transaction): TransactionChanges {
    const changes: TransactionChanges = {};
    if (draft.amount !== undefined) {
        changes.amount = draft.amount;
        changes.currency = draft.currency ?? transaction.modifiedCurrency ?? transaction.currency;
    }
    if (draft.category !== undefined) {
        changes.category = draft.category;
    }
    const trimmedComment = draft.comment?.trim();
    if (trimmedComment) {
        changes.comment = trimmedComment;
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

/** The expense's thread when it isn't loaded yet: the fields the tax update reads to write to it */
function buildThreadReportStub(reportID: string, expenseReport: OnyxEntry<Report>): Report {
    return {
        reportID,
        parentReportID: expenseReport?.reportID,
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
        // A deleted tax is saved by its own update, so getTransactionChanges leaves the empty tax code out.
        draft.taxCode === ''
    );
}

function useSaveViolationFixerDraft({transaction, expenseReport, transactionThreadReport, duplicateTransactionIDs, ensureTransactionThreadReportID}: SaveViolationFixerDraftParams) {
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
    const commentReport = transactionThreadReport ?? expenseReport;
    const commentAncestors = useAncestors(commentReport);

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
        const pendingTransaction: Transaction = {...(transactions?.[transactionKey] ?? transaction), comment: {...(transactions?.[transactionKey] ?? transaction).comment}};
        pendingTransactions[transactionKey] = pendingTransaction;

        // Hold removal and tax deletion are written to the expense's thread, which may not be loaded yet.
        const needsThread = !!draft.shouldRemoveHold || draft.taxCode === '';
        const threadReportID = needsThread ? (transactionThreadReport?.reportID ?? ensureTransactionThreadReportID()) : undefined;

        const markAsCashThreadReportID = draft.shouldMarkAsCash ? ensureTransactionThreadReportID() : undefined;
        if (markAsCashThreadReportID) {
            markAsCash(transactionID, markAsCashThreadReportID, getPendingViolations(transactionID));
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
            const threadReport =
                transactionThreadReport ??
                // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the fixer is an RHP screen opened from Home, never inside a SearchScopeProvider, so its cards show live data
                (await Onyx.get(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`)) ??
                buildThreadReportStub(threadReportID, expenseReport);
            updateMoneyRequestTaxRate({
                ...taxUpdateParams,
                ...(await readSaveOnlyParams(expenseReport?.policyID)),
                reportPolicyTags: policyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${expenseReport?.policyID}`],
                parentReportNameValuePairs: reportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${expenseReport?.reportID}`],
                transactionThreadReport: threadReport,
                parentReport: expenseReport,
                iouReportOwnerLogin: expenseReportOwnerLogin,
                policy,
                transactionID,
                transaction,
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

        const changes = getTransactionChanges(draft, transaction);
        const hasTagChanges = !!draft.tagChanges && Object.keys(draft.tagChanges).length > 0;
        if (Object.keys(changes).length > 0 || hasTagChanges) {
            updateMultipleMoneyRequests({
                translate,
                transactionIDs: [transactionID],
                changes,
                bulkEditTagChanges: draft.tagChanges,
                policy,
                reports,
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

        const trimmedReason = draft.reason?.trim();
        if (trimmedReason && commentReport?.reportID) {
            addComment({
                report: commentReport,
                notifyReportID: commentReport.reportID,
                ancestors: commentAncestors,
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
export {hasDraftChanges};
export type {ViolationFixerDraft};
