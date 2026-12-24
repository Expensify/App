import type {LocaleContextProps} from '@components/LocaleContextProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import {convertToBackendAmount} from '@libs/CurrencyUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import {getServerAnchoredDBTime} from '@libs/NetworkState';
import * as NumberUtils from '@libs/NumberUtils';
import {getLoginByAccountID} from '@libs/PersonalDetailsUtils';
import {getDistanceRateCustomUnitRate, getPolicyForDistanceRateID, getTagLists, hasDependentTags} from '@libs/PolicyUtils';
import {getIOUActionsByTransactionID} from '@libs/ReportActionsUtils';
import type {TransactionDetails} from '@libs/ReportUtils';
import {
    buildOptimisticCreatedReportAction,
    buildOptimisticModifiedExpenseReportAction,
    buildTransactionThread,
    canEditFieldOfMoneyRequest,
    findSelfDMReportID,
    generateReportID,
    getOutstandingChildRequest,
    getParsedComment,
    getTransactionDetails,
    isExpenseReport,
    isInvoiceReport as isInvoiceReportReportUtils,
    isSelfDM,
    shouldEnableNegative,
} from '@libs/ReportUtils';
import {applyTagChanges} from '@libs/TagsOptionsListUtils';
import {
    calculateTaxAmount,
    getAmount,
    getClearedPendingFields,
    getCurrency,
    getDefaultTaxCode,
    getTaxValue,
    getUpdatedTransaction,
    hasReceipt,
    isDistanceRequest,
    isFailedScanAmountPlaceholder,
    isOnHold,
    isSplitChildTransaction,
    shouldShowAttendees,
} from '@libs/TransactionUtils';
import {removeTransactionFromDuplicateTransactionViolation} from '@libs/TransactionUtils/duplicates';
import ViolationsUtils from '@libs/Violations/ViolationsUtils';

import CONST from '@src/CONST';
import type {IOUType} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';
import type {BulkEditActionContext} from '@src/types/onyx/Request';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';
import type {TransactionChanges} from '@src/types/onyx/Transaction';

import type {NullishDeep, OnyxCollection, OnyxEntry, OnyxUpdate} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {deepEqual} from 'fast-equals';
// lodashUnionBy de-dupes recent attendees by email/displayName in one pass; no lodash-free equivalent is used here
// eslint-disable-next-line you-dont-need-lodash-underscore/union-by
import lodashUnionBy from 'lodash/unionBy';
import Onyx from 'react-native-onyx';

import {getRecentAttendees} from '.';
import {
    setDraftHasUserEdits,
    setMoneyRequestAmount,
    setMoneyRequestAttendees,
    setMoneyRequestBillable,
    setMoneyRequestCategory,
    setMoneyRequestCreated,
    setMoneyRequestCurrency,
    setMoneyRequestDescription,
    setMoneyRequestMerchant,
    setMoneyRequestReimbursable,
    setMoneyRequestTag,
    setMoneyRequestTaxRateValues,
} from './MoneyRequest';
import {getUpdatedMoneyRequestReportData} from './MoneyRequestBuilder';
import {updateSplitSharesForNewTotal} from './Split';

type BulkEditWriteOnyxData = {
    optimisticData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
            | typeof ONYXKEYS.COLLECTION.SNAPSHOT
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.NVP_RECENT_ATTENDEES
        >
    >;
    successData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
            | typeof ONYXKEYS.COLLECTION.SNAPSHOT
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
        >
    >;
    failureData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
            | typeof ONYXKEYS.COLLECTION.SNAPSHOT
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
        >
    >;
    bulkEditActionContext?: BulkEditActionContext;
};

/** Returns a copy of the transaction without the attendee fields. Onyx MERGE leaves the absent keys untouched. */
function omitAttendees(transaction: OnyxTypes.Transaction): OnyxTypes.Transaction {
    const transactionWithoutAttendees = {...transaction, comment: {...transaction.comment}};
    delete transactionWithoutAttendees.modifiedAttendees;
    delete transactionWithoutAttendees.comment.attendees;
    return transactionWithoutAttendees;
}

function mergeBulkEditOnyxData(first: BulkEditWriteOnyxData, second: BulkEditWriteOnyxData): BulkEditWriteOnyxData {
    return {
        optimisticData: [...first.optimisticData, ...second.optimisticData],
        successData: [...first.successData, ...second.successData],
        failureData: [...first.failureData, ...second.failureData],
        bulkEditActionContext: first.bulkEditActionContext ?? second.bulkEditActionContext,
    };
}

type UpdateMultipleMoneyRequestsChanges =
    | {
          /** The expenses to edit */
          transactionIDs: string[];

          /** The same changes for every expense, from the bulk-edit page */
          changes: TransactionChanges;

          /** Per-level tag edits from the bulk-edit draft, keyed by tag list index. */
          bulkEditTagChanges?: Record<string, string>;
          changesByTransactionID?: never;
      }
    | {
          transactionIDs?: never;
          changes?: never;
          bulkEditTagChanges?: never;

          /** Different changes for each expense, keyed by the expenses to edit, from table edit mode. An empty description is a real edit that clears it. */
          changesByTransactionID: Record<string, TransactionChanges>;
      };

type UpdateMultipleMoneyRequestsParams = UpdateMultipleMoneyRequestsChanges & {
    translate: LocaleContextProps['translate'];
    policy: OnyxEntry<OnyxTypes.Policy>;
    reports: OnyxCollection<OnyxTypes.Report>;
    transactions: OnyxCollection<OnyxTypes.Transaction>;
    reportActions: OnyxCollection<OnyxTypes.ReportActions>;
    policyCategories: OnyxCollection<OnyxTypes.PolicyCategories>;
    policyTags: OnyxCollection<OnyxTypes.PolicyTagLists>;
    /** Per-policy tags read state. A policy's tag list count is only trusted once its tags have fully loaded. */
    policyTagsLoadingStates?: OnyxCollection<OnyxTypes.PolicyDataLoadingState>;
    violations: OnyxCollection<OnyxTypes.TransactionViolations>;
    reportNameValuePairs?: OnyxCollection<OnyxTypes.ReportNameValuePairs>;
    hash?: number;
    allPolicies?: OnyxCollection<OnyxTypes.Policy>;
    currentUserAccountID: number;
    delegateAccountID: number | undefined;
    personalPolicyOutputCurrency?: string;
    personalDetailsList: OnyxEntry<OnyxTypes.PersonalDetailsList>;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    isVendorMatchingBetaEnabled: boolean | undefined;
};

function writeBulkEditMoneyRequest(
    params: {
        transactionID: string;
        reportActionID: string;
        updates: string;
    },
    onyxData?: BulkEditWriteOnyxData,
) {
    API.write(WRITE_COMMANDS.UPDATE_MONEY_REQUEST, params, onyxData);
}

function writeBulkEditMoneyRequestAttendees(
    params: {
        transactionID: string;
        attendees: string;
        reportActionID?: string;
        reportID?: string;
    },
    onyxData?: BulkEditWriteOnyxData,
) {
    API.write(WRITE_COMMANDS.UPDATE_MONEY_REQUEST_ATTENDEES, params, onyxData);
}

/** Returns the IDs of the expenses it sent an update for. It skips an expense it can't find or that has nothing to change. */
function updateMultipleMoneyRequests({
    translate,
    transactionIDs,
    changes: sharedChanges,
    bulkEditTagChanges,
    changesByTransactionID,
    policy,
    reports,
    transactions,
    reportActions,
    policyCategories,
    policyTags,
    policyTagsLoadingStates,
    violations,
    reportNameValuePairs,
    hash,
    allPolicies,
    currentUserAccountID,
    delegateAccountID,
    personalPolicyOutputCurrency,
    personalDetailsList,
    getCurrencyDecimals,
    getCurrencySymbol,
    rules,
    isVendorMatchingBetaEnabled,
}: UpdateMultipleMoneyRequestsParams): string[] {
    const updatedTransactionIDs: string[] = [];
    // Per-report running state so iterations in the same report see earlier edits (totals, transactions, snapshot).
    const optimisticReportsByID: Record<string, OnyxTypes.Report> = {};
    const optimisticTransactionsByReportID: Record<string, Record<string, OnyxTypes.Transaction>> = {};
    const callerTransactionsByReportID: Record<string, Record<string, OnyxTypes.Transaction>> = {};
    for (const txn of Object.values(transactions ?? {})) {
        if (!txn?.reportID || !txn.transactionID) {
            continue;
        }
        (callerTransactionsByReportID[txn.reportID] ??= {})[txn.transactionID] = txn;
    }

    // Edited expenses usually share a few reports, so index each report's IOU actions once instead of scanning them per expense
    const iouActionsByReportActionsKey = new Map<string, Map<string, OnyxTypes.ReportAction>>();
    const getIOUAction = (reportActionsKey: `${typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS}${string}`, transactionID: string) => {
        let iouActionsByTransactionID = iouActionsByReportActionsKey.get(reportActionsKey);
        if (!iouActionsByTransactionID) {
            iouActionsByTransactionID = getIOUActionsByTransactionID(reportActions?.[reportActionsKey] ?? {});
            iouActionsByReportActionsKey.set(reportActionsKey, iouActionsByTransactionID);
        }
        return iouActionsByTransactionID.get(transactionID);
    };

    // Expenses in a bulk edit can belong to different workspaces, each with its own tag rules.
    const tagChecksByPolicyID = new Map<string | undefined, {hasDependentTags: boolean; enabledTagsByListName: Map<string, boolean>}>();
    const getTagChecks = (transactionPolicy: OnyxEntry<OnyxTypes.Policy>, transactionPolicyTagList: OnyxEntry<OnyxTypes.PolicyTagLists>) => {
        let tagChecks = tagChecksByPolicyID.get(transactionPolicy?.id);
        if (!tagChecks) {
            const policyHasDependentTags = hasDependentTags(transactionPolicy, transactionPolicyTagList);
            tagChecks = {
                hasDependentTags: policyHasDependentTags,
                enabledTagsByListName: ViolationsUtils.getEnabledTagsByListName(transactionPolicyTagList, policyHasDependentTags),
            };
            tagChecksByPolicyID.set(transactionPolicy?.id, tagChecks);
        }
        return tagChecks;
    };

    // The bulk edit page treats an empty description as "leave unchanged". Only table edit mode (changesByTransactionID) can clear one.
    const isDescriptionEdit = (comment: string | undefined): comment is string => comment !== undefined && (!!changesByTransactionID || !!comment);

    const editedTransactionIDs = new Set(changesByTransactionID ? Object.keys(changesByTransactionID) : (transactionIDs ?? []));
    for (const transactionID of editedTransactionIDs) {
        const transaction = transactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
        const changes = changesByTransactionID?.[transactionID] ?? sharedChanges;
        if (!transaction || !changes) {
            continue;
        }

        const iouReport = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${transaction.reportID}`] ?? undefined;
        const baseIouReport = iouReport?.reportID ? (optimisticReportsByID[iouReport.reportID] ?? iouReport) : iouReport;
        const isFromExpenseReport = isExpenseReport(baseIouReport);

        const transactionReportActions = reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transaction.reportID}`] ?? {};
        let reportAction = getIOUAction(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transaction.reportID}`, transactionID);

        // Track expenses created via self DM are stored with reportID = UNREPORTED_REPORT_ID ('0')
        // because they have never been submitted to a report. As a result, the lookup above returns
        // nothing — the IOU action is stored under the self DM report (chat with yourself, unique
        // per user) rather than under transaction.reportID. Without this fallback we cannot resolve
        // the transaction thread, which means no optimistic MODIFIED_EXPENSE comment would be
        // generated during bulk edit for these expenses.
        if (!reportAction && (!transaction.reportID || transaction.reportID === CONST.REPORT.UNREPORTED_REPORT_ID)) {
            const selfDMReportID = findSelfDMReportID(reports);
            if (selfDMReportID) {
                reportAction = getIOUAction(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReportID}`, transactionID);
            }
        }

        let transactionThreadReportID = reportAction?.childReportID ?? transaction.transactionThreadReportID;
        let transactionThread = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`] ?? null;

        // Offline-created expenses can be missing a transaction thread until it's opened once.
        // Ensure the thread exists locally before adding optimistic MODIFIED_EXPENSE actions so
        // bulk-edit comments are visible immediately while still offline.
        // We intentionally avoid calling createTransactionThreadReport here because it fires
        // an OpenReport API command per expense, which floods the queue and hangs the UI on
        // large reports (40-50+ expenses). The backend already creates the transaction thread
        // when processing UpdateMoneyRequest, so we only need local Onyx state.
        let didCreateThreadInThisIteration = false;
        if (!transactionThreadReportID && iouReport?.reportID) {
            const optimisticTransactionThreadReportID = generateReportID();
            const optimisticTransactionThread = buildTransactionThread(reportAction, iouReport, currentUserAccountID, undefined, optimisticTransactionThreadReportID);
            if (optimisticTransactionThread?.reportID) {
                transactionThreadReportID = optimisticTransactionThread.reportID;
                transactionThread = optimisticTransactionThread;
                didCreateThreadInThisIteration = true;
            }
        }

        const isUnreportedExpense = !transaction.reportID || transaction.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
        // Category, tag, tax, and billable only apply to expense/invoice reports and unreported (track) expenses.
        // For plain IOU transactions these fields are not applicable and must be silently skipped.
        const supportsExpenseFields = isUnreportedExpense || isFromExpenseReport || isInvoiceReportReportUtils(baseIouReport ?? undefined);
        // Split children must keep their amount/currency/tax in sync with the split parent's totals.
        // Allow coding fields (category, tag, merchant, etc.) but block these so we never put the split out of sync.
        const isSplitChild = isSplitChildTransaction(transaction);
        // Use the transaction's own policy for all per-transaction checks (permissions, tax, change-diffing).
        // Falls back to the shared bulk-edit policy when the transaction's workspace cannot be resolved.
        const transactionPolicy = (iouReport?.policyID ? allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${iouReport.policyID}`] : undefined) ?? policy;
        const canEditField = (field: ValueOf<typeof CONST.EDIT_REQUEST_FIELD>) => {
            // Unreported (track) expenses have no report, so there is no reportAction to validate against.
            // They are never approved or settled, so all bulk-editable fields are allowed.
            if (isUnreportedExpense) {
                return true;
            }

            return canEditFieldOfMoneyRequest({
                reportAction,
                fieldToEdit: field,
                transaction,
                report: iouReport,
                policy: transactionPolicy,
                reportNameValuePairs,
                reportActions: transactionReportActions,
                rules,
            });
        };

        const transactionChanges: TransactionChanges = {};
        let currentDetails: TransactionDetails | undefined;
        const addChangedField = <Field extends keyof TransactionChanges & keyof TransactionDetails>(field: Field, value: TransactionChanges[Field]) => {
            // Re-entering a failed-scan placeholder amount must still submit so it clears the scan error.
            if (field === 'amount' && isFailedScanAmountPlaceholder(transaction)) {
                transactionChanges[field] = value;
                return;
            }

            if (!currentDetails) {
                const iouType = isInvoiceReportReportUtils(baseIouReport ?? undefined) ? CONST.IOU.TYPE.INVOICE : CONST.IOU.TYPE.SUBMIT;
                const shouldAllowNegative = shouldEnableNegative(baseIouReport ?? undefined, transactionPolicy, iouType);
                currentDetails = getTransactionDetails(transaction, transactionPolicy, shouldAllowNegative);
            }

            if (!currentDetails || !deepEqual(value, currentDetails[field])) {
                transactionChanges[field] = value;
            }
        };

        if (changes.merchant && canEditField(CONST.EDIT_REQUEST_FIELD.MERCHANT)) {
            addChangedField('merchant', changes.merchant);
        }
        if (changes.created && canEditField(CONST.EDIT_REQUEST_FIELD.DATE)) {
            addChangedField('created', changes.created);
        }
        const editableAmount = changes.amount !== undefined && !isSplitChild && canEditField(CONST.EDIT_REQUEST_FIELD.AMOUNT) ? changes.amount : undefined;
        if (editableAmount !== undefined) {
            addChangedField('amount', editableAmount);
        }
        // When bulk-editing amount on a taxed expense without also changing taxCode, recompute
        // taxAmount from the transaction's existing taxCode so offline optimistic data and the
        // queued payload stay in sync with the new amount. Skip when the rate can't be resolved
        // (e.g. cross-policy bulk edit where the transaction's own policy is missing from cache)
        // to avoid silently overwriting a non-zero taxAmount with 0.
        if (changes.amount !== undefined && !isSplitChild && !changes.taxCode && transaction.taxCode && supportsExpenseFields && canEditField(CONST.EDIT_REQUEST_FIELD.TAX_RATE)) {
            const taxValue = getTaxValue(transactionPolicy, transaction, transaction.taxCode);
            if (taxValue) {
                const decimals = getCurrencyDecimals(getCurrency(transaction));
                const taxAmount = calculateTaxAmount(taxValue, Math.abs(changes.amount), decimals);
                addChangedField('taxAmount', convertToBackendAmount(taxAmount));
            }
        }
        if (changes.currency && !isSplitChild && canEditField(CONST.EDIT_REQUEST_FIELD.CURRENCY)) {
            addChangedField('currency', changes.currency);
        }
        if (changes.category !== undefined && supportsExpenseFields && canEditField(CONST.EDIT_REQUEST_FIELD.CATEGORY)) {
            addChangedField('category', changes.category);
        }

        // Use bulkEditTagChanges to save tag changes. changes.tag is only for display.
        const editedTagIndexes = bulkEditTagChanges ? Object.keys(bulkEditTagChanges) : [];
        if (editedTagIndexes.length > 0 && supportsExpenseFields && canEditField(CONST.EDIT_REQUEST_FIELD.TAG)) {
            // Rebuild from each transaction's own tag to keep the unchanged levels.
            const transactionPolicyTagList = policyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${transactionPolicy?.id}`];
            const {hasDependentTags: transactionHasDependentTags} = getTagChecks(transactionPolicy, transactionPolicyTagList);
            const transactionHasMultipleTagLists = transactionPolicy?.hasMultipleTagLists ?? false;
            // A partially loaded tag collection can hold fewer tag lists than the policy, so only drop values for removed
            // tag lists once this policy's tags have fully loaded
            const hasLoadedTransactionPolicyTags = !!policyTagsLoadingStates?.[`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_TAGS_LOADING_STATE}${transactionPolicy?.id}`]?.hasOnceLoaded;
            const transactionTagListCount = hasLoadedTransactionPolicyTags ? getTagLists(transactionPolicyTagList).length : undefined;
            const reconstructedTag = applyTagChanges(transaction.tag ?? '', bulkEditTagChanges ?? {}, {
                policyTags: transactionPolicyTagList,
                hasDependentTags: transactionHasDependentTags,
                hasMultipleTagLists: transactionHasMultipleTagLists,
                tagListCount: transactionTagListCount,
            });
            addChangedField('tag', reconstructedTag);
        }
        if (isDescriptionEdit(changes.comment) && canEditField(CONST.EDIT_REQUEST_FIELD.DESCRIPTION)) {
            addChangedField('comment', getParsedComment(changes.comment));
        }
        if (changes.taxCode && supportsExpenseFields && !isSplitChild && canEditField(CONST.EDIT_REQUEST_FIELD.TAX_RATE)) {
            const taxValue = getTaxValue(transactionPolicy, transaction, changes.taxCode);
            // The tax amount is sent together with a currency change, so round it to the new currency's decimals.
            const decimals = getCurrencyDecimals(transactionChanges.currency ?? getCurrency(transaction));
            // Use the editable amount for tax even if it matched the current value and was omitted from the update.
            const effectiveAmount = Math.abs(editableAmount ?? getAmount(transaction));
            const taxAmount = convertToBackendAmount(calculateTaxAmount(taxValue, effectiveAmount, decimals));
            // When the server receives a currency change with no tax rate, it applies the new currency's default rate.
            // So if a rate was picked, send it alongside the currency even when the expense already has that rate.
            // The currency is only in the changes when it differs from the expense's current one.
            if (transactionChanges.currency) {
                transactionChanges.taxCode = changes.taxCode;
                transactionChanges.taxValue = taxValue;
                transactionChanges.taxAmount = taxAmount;
            } else {
                addChangedField('taxCode', changes.taxCode);
                addChangedField('taxValue', taxValue);
                addChangedField('taxAmount', taxAmount);
            }
        }

        if (changes.billable !== undefined && supportsExpenseFields && canEditField(CONST.EDIT_REQUEST_FIELD.BILLABLE)) {
            addChangedField('billable', changes.billable);
        }
        if (changes.reimbursable !== undefined && canEditField(CONST.EDIT_REQUEST_FIELD.REIMBURSABLE)) {
            addChangedField('reimbursable', changes.reimbursable);
        }
        if (changes.attendees && supportsExpenseFields && canEditField(CONST.EDIT_REQUEST_FIELD.ATTENDEES) && shouldShowAttendees(CONST.IOU.TYPE.SUBMIT, transactionPolicy)) {
            addChangedField('attendees', changes.attendees);
        }

        const updates: Record<string, string | number | boolean> = {};
        if (transactionChanges.merchant) {
            updates.merchant = transactionChanges.merchant;
        }
        if (transactionChanges.created) {
            updates.created = transactionChanges.created;
        }
        if (transactionChanges.currency) {
            updates.currency = transactionChanges.currency;
        }
        if (transactionChanges.category !== undefined) {
            updates.category = transactionChanges.category;
        }
        // An empty tag deletes it, as an empty category does.
        if (transactionChanges.tag !== undefined) {
            updates.tag = transactionChanges.tag;
        }
        if (isDescriptionEdit(transactionChanges.comment)) {
            updates.comment = transactionChanges.comment;
        }
        if (transactionChanges.taxCode) {
            updates.taxCode = transactionChanges.taxCode;
        }
        if (transactionChanges.taxValue) {
            updates.taxValue = transactionChanges.taxValue;
        }
        if (transactionChanges.taxAmount !== undefined) {
            updates.taxAmount = transactionChanges.taxAmount;
        }
        if (transactionChanges.amount !== undefined) {
            updates.amount = transactionChanges.amount;
        }
        if (transactionChanges.billable !== undefined) {
            updates.billable = transactionChanges.billable;
        }
        if (transactionChanges.reimbursable !== undefined) {
            updates.reimbursable = transactionChanges.reimbursable;
        }

        // The API requires the email key even for external guests who have no email.
        const serializedAttendees = transactionChanges.attendees
            ? JSON.stringify(
                  transactionChanges.attendees.map(({avatarUrl, displayName, email}) => ({
                      avatarUrl,
                      displayName,
                      email: email ?? '',
                  })),
              )
            : undefined;

        const hasGenericUpdates = Object.keys(updates).length > 0;

        // Skip if no updates
        if (!hasGenericUpdates && !serializedAttendees) {
            continue;
        }

        updatedTransactionIDs.push(transactionID);

        // Generate optimistic report action ID
        const modifiedExpenseReportActionID = NumberUtils.rand64();

        const optimisticData: Array<
            OnyxUpdate<
                | typeof ONYXKEYS.COLLECTION.TRANSACTION
                | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
                | typeof ONYXKEYS.COLLECTION.REPORT
                | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
                | typeof ONYXKEYS.NVP_RECENT_ATTENDEES
            >
        > = [];
        const successData: Array<
            OnyxUpdate<
                typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            >
        > = [];
        const failureData: Array<
            OnyxUpdate<
                typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            >
        > = [];
        const snapshotOptimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [];
        const snapshotSuccessData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [];
        const snapshotFailureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [];

        // UpdateMoneyRequest and UpdateMoneyRequestAttendees can succeed or fail on their own,
        // so the attendees data is collected separately and sent with its own command.
        const attendeesOptimisticData: BulkEditWriteOnyxData['optimisticData'] = [];
        const attendeesSuccessData: BulkEditWriteOnyxData['successData'] = [];
        const attendeesFailureData: BulkEditWriteOnyxData['failureData'] = [];

        // If we created the transaction thread optimistically above, seed it into Onyx
        // so the MODIFIED_EXPENSE action has somewhere to land. On success the server's
        // OpenReport data (triggered by UpdateMoneyRequest) will overwrite these values.
        // Also link the thread back: set childReportID on the parent IOU action and
        // transactionThreadReportID on the transaction so subsequent offline edits of the
        // same expense reuse this thread instead of generating a new one each time.
        if (didCreateThreadInThisIteration && transactionThread && transactionThreadReportID) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`,
                value: transactionThread,
            });
            // Link childReportID on the parent IOU report action
            if (reportAction?.reportActionID && iouReport?.reportID) {
                optimisticData.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`,
                    value: {[reportAction.reportActionID]: {childReportID: transactionThreadReportID}},
                });
                failureData.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`,
                    value: {[reportAction.reportActionID]: {childReportID: null}},
                });
            }
            failureData.push({
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`,
                value: null,
            });
        }

        // Attendees are kept apart from the other changes because they are sent by a different command.
        const {attendees: updatedAttendees, ...genericChanges} = transactionChanges;
        const hasAttendeesUpdate = !!serializedAttendees;
        const isOptimisticThread = didCreateThreadInThisIteration || transactionThread?.ownerAccountID === CONST.POLICY.OWNER_ACCOUNT_ID_FAKE;

        // UpdateMoneyRequestAttendees does not create threads, so a new thread maintains a single combined action.
        const shouldSplitAttendeesAction = hasAttendeesUpdate && hasGenericUpdates && !!transactionThreadReportID && !didCreateThreadInThisIteration;
        const splitAttendeesActionID = shouldSplitAttendeesAction ? NumberUtils.rand64() : undefined;
        let attendeesRequestActionID = splitAttendeesActionID;
        if (!hasGenericUpdates && !didCreateThreadInThisIteration) {
            // An attendees-only edit has no UpdateMoneyRequest, so the shared action belongs to this command.
            attendeesRequestActionID = modifiedExpenseReportActionID;
        }

        // Pending fields for the transaction
        const pendingFields: OnyxTypes.Transaction['pendingFields'] = Object.fromEntries(Object.keys(genericChanges).map((field) => [field, CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE]));
        const clearedPendingFields = getClearedPendingFields(genericChanges);

        const errorFields = Object.fromEntries(Object.keys(pendingFields).map((field) => [field, getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericEditFailureMessage')]));

        // Build updated transaction
        const updatedTransaction = getUpdatedTransaction({
            translate,
            transaction,
            transactionChanges,
            isFromExpenseReport,
            policy: transactionPolicy,
            policies: allPolicies,
            personalPolicyOutputCurrency,
            getCurrencySymbol,
            getCurrencyDecimals,
            rules,
        });
        const isTransactionOnHold = isOnHold(transaction);

        // Transaction snapshots for the generic payloads, stripped of the fields the attendees command owns.
        const genericUpdatedTransaction = hasAttendeesUpdate ? omitAttendees(updatedTransaction) : updatedTransaction;
        const genericTransaction = hasAttendeesUpdate ? omitAttendees(transaction) : transaction;

        // Optimistically update violations so they disappear immediately when the edited field resolves them.
        // Skip for unreported expenses: they have no iouReport context so isSelfDM() returns false,
        // which would incorrectly trigger policy-required violations (e.g. missingCategory).
        let optimisticViolationsData: ReturnType<typeof ViolationsUtils.getViolationsOnyxData> | undefined;
        let currentTransactionViolations: OnyxTypes.TransactionViolation[] | undefined;
        if (transactionPolicy && !isUnreportedExpense) {
            currentTransactionViolations = violations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`] ?? [];
            // The fields a duplicate match is based on
            const hasDuplicateMatchFieldChange = transactionChanges.amount !== undefined || !!transactionChanges.created || !!transactionChanges.currency;
            let optimisticViolations = hasDuplicateMatchFieldChange
                ? currentTransactionViolations.filter((violation) => violation.name !== CONST.VIOLATIONS.DUPLICATED_TRANSACTION)
                : currentTransactionViolations;
            optimisticViolations =
                transactionChanges.category !== undefined && transactionChanges.category === ''
                    ? optimisticViolations.filter((violation) => violation.name !== CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY)
                    : optimisticViolations;
            optimisticViolations =
                transactionChanges.tag !== undefined && transactionChanges.tag === ''
                    ? optimisticViolations.filter((violation) => violation.name !== CONST.VIOLATIONS.TAG_OUT_OF_POLICY)
                    : optimisticViolations;
            const transactionPolicyTagList = policyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${transactionPolicy?.id}`] ?? {};
            const transactionPolicyCategories = policyCategories?.[`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${transactionPolicy?.id}`] ?? {};
            const customUnitRateID = isDistanceRequest(updatedTransaction) ? updatedTransaction.comment?.customUnit?.customUnitRateID : undefined;
            const distanceOriginalPolicy =
                customUnitRateID && !getDistanceRateCustomUnitRate(transactionPolicy, customUnitRateID) ? getPolicyForDistanceRateID(customUnitRateID, allPolicies) : undefined;
            optimisticViolationsData = ViolationsUtils.getViolationsOnyxData({
                updatedTransaction,
                transactionViolations: optimisticViolations,
                policy: transactionPolicy,
                policyTagList: transactionPolicyTagList,
                policyCategories: transactionPolicyCategories,
                ...getTagChecks(transactionPolicy, transactionPolicyTagList),
                isInvoiceTransaction: isInvoiceReportReportUtils(iouReport),
                isSelfDM: isSelfDM(iouReport),
                iouReport,
                ownerLogin: getLoginByAccountID(iouReport?.ownerAccountID, personalDetailsList),
                isFromExpenseReport,
                distanceOriginalPolicy,
                isVendorMatchingBetaEnabled,
            });
            optimisticData.push(optimisticViolationsData);
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
                value: currentTransactionViolations,
            });

            // As the single-field amount and date updates do, the expenses this one duplicated stop pointing at it. An
            // expense edited in the same batch writes its own violations, so it is left out.
            if (hasDuplicateMatchFieldChange) {
                const duplicateTransactionIDs = currentTransactionViolations.find((violation) => violation.name === CONST.VIOLATIONS.DUPLICATED_TRANSACTION)?.data?.duplicates ?? [];
                const violationsToClean: OnyxCollection<OnyxTypes.TransactionViolations> = {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`]: currentTransactionViolations,
                };
                for (const duplicateTransactionID of duplicateTransactionIDs) {
                    if (!editedTransactionIDs.has(duplicateTransactionID)) {
                        violationsToClean[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicateTransactionID}`] =
                            violations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicateTransactionID}`];
                    }
                }
                removeTransactionFromDuplicateTransactionViolation({optimisticData, successData, failureData}, transactionID, transactions, violationsToClean);
            }
        }

        // The patches the attendees command owns, shared between the transaction and the search snapshot.
        const attendeesOptimisticTransaction = {
            comment: {attendees: updatedAttendees},
            modifiedAttendees: updatedAttendees,
            pendingFields: {attendees: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        };
        const attendeesSuccessTransaction = {pendingFields: {attendees: null}};
        const attendeesFailureTransaction = {
            comment: {attendees: transaction.comment?.attendees ?? null},
            modifiedAttendees: transaction.modifiedAttendees ?? null,
            pendingFields: {attendees: null},
        };

        if (hasAttendeesUpdate) {
            // Clear overLimit when new attendee count pushes the expense past the per-attendee limit.
            const overLimitViolation = currentTransactionViolations?.find((violation) => violation.name === CONST.VIOLATIONS.OVER_LIMIT);
            if (overLimitViolation) {
                const limitForSingleAttendee = overLimitViolation.data?.amount ?? 0;
                if (limitForSingleAttendee * (updatedAttendees?.length ?? 1) > Math.abs(getAmount(transaction))) {
                    attendeesOptimisticData.push({
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
                        value: currentTransactionViolations?.filter((violation) => violation.name !== CONST.VIOLATIONS.OVER_LIMIT) ?? [],
                    });
                    attendeesFailureData.push({
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
                        value: currentTransactionViolations ?? [],
                    });
                }
            }

            attendeesOptimisticData.push(
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.NVP_RECENT_ATTENDEES,
                    value: lodashUnionBy(
                        updatedAttendees?.map(({avatarUrl, displayName, email}) => ({avatarUrl, displayName, ...(email ? {email} : {})})) ?? [],
                        getRecentAttendees(),
                        // Use || so empty-string emails fall back to displayName for the union key
                        (attendee) => attendee.email || attendee.displayName,
                    ).slice(0, CONST.IOU.MAX_RECENT_ATTENDEES),
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
                    value: {...attendeesOptimisticTransaction, errorFields: {attendees: null}},
                },
            );
            attendeesSuccessData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
                value: attendeesSuccessTransaction,
            });
            attendeesFailureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
                value: {...attendeesFailureTransaction, errorFields: {attendees: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericEditFailureMessage')}},
            });
        }

        // Optimistic transaction update
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: {
                ...genericUpdatedTransaction,
                pendingFields,
                isLoading: false,
                errorFields: null,
                // Link the optimistic thread back to the transaction so subsequent
                // offline edits reuse it instead of generating a new thread each time.
                ...(didCreateThreadInThisIteration && transactionThreadReportID ? {transactionThreadReportID} : {}),
            },
        });

        // Optimistically update the search snapshot so the search list reflects the
        // new values immediately (the snapshot is the exclusive data source for search
        // result rendering and is not automatically updated by the TRANSACTION write above).
        if (hash) {
            // Initializing as an empty typed object to allow dynamic key assignment resolves TypeScript type inference issue
            const optimisticSnapshotData: NullishDeep<SearchResultDataType> = {};
            optimisticSnapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`] = {...genericUpdatedTransaction, pendingFields};
            if (optimisticViolationsData && optimisticViolationsData.onyxMethod === Onyx.METHOD.SET) {
                optimisticSnapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`] = optimisticViolationsData.value;
            }
            snapshotOptimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}` as const,
                value: {
                    data: optimisticSnapshotData,
                },
            });
            // Initializing as an empty typed object to allow dynamic key assignment resolves TypeScript type inference issue
            const successSnapshotData: NullishDeep<SearchResultDataType> = {};
            successSnapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`] = {pendingFields: clearedPendingFields};
            snapshotSuccessData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}` as const,
                value: {
                    data: successSnapshotData,
                },
            });
            // Initializing as an empty typed object to allow dynamic key assignment resolves TypeScript type inference issue
            const failureSnapshotData: NullishDeep<SearchResultDataType> = {};
            failureSnapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`] = {...genericTransaction, pendingFields: clearedPendingFields};
            if (currentTransactionViolations) {
                failureSnapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`] = currentTransactionViolations;
            }
            snapshotFailureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}` as const,
                value: {
                    data: failureSnapshotData,
                },
            });

            if (hasAttendeesUpdate) {
                const attendeesOptimisticSnapshotData: NullishDeep<SearchResultDataType> = {};
                const attendeesSuccessSnapshotData: NullishDeep<SearchResultDataType> = {};
                const attendeesFailureSnapshotData: NullishDeep<SearchResultDataType> = {};
                attendeesOptimisticSnapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`] = attendeesOptimisticTransaction;
                attendeesSuccessSnapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`] = attendeesSuccessTransaction;
                attendeesFailureSnapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`] = attendeesFailureTransaction;
                attendeesOptimisticData.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}` as const,
                    value: {data: attendeesOptimisticSnapshotData},
                });
                attendeesSuccessData.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}` as const,
                    value: {data: attendeesSuccessSnapshotData},
                });
                attendeesFailureData.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}` as const,
                    value: {data: attendeesFailureSnapshotData},
                });
            }
        }

        // UpdateMoneyRequest never saves the attendees, so its message must not mention them when
        // UpdateMoneyRequestAttendees writes its own message for that change.
        const genericActionChanges = shouldSplitAttendeesAction ? genericChanges : transactionChanges;

        // To build proper offline update message, we need to include the currency
        const optimisticTransactionChanges =
            genericActionChanges?.amount !== undefined && !genericActionChanges?.currency ? {...genericActionChanges, currency: getCurrency(transaction)} : genericActionChanges;

        // Build optimistic modified expense report action
        const optimisticReportAction = buildOptimisticModifiedExpenseReportAction(
            transactionThread,
            transaction,
            optimisticTransactionChanges,
            isFromExpenseReport,
            transactionPolicy,
            delegateAccountID,
            updatedTransaction,
        );

        // The attendees command's own message, so the change still shows up right away (and offline).
        // Both actions are built in the same instant, so a tie would fall back to the random reportActionID:
        // sort this one after the generic one, the order the server saves them in.
        const optimisticAttendeesReportAction = splitAttendeesActionID
            ? {
                  ...buildOptimisticModifiedExpenseReportAction(
                      transactionThread,
                      transaction,
                      {attendees: updatedAttendees},
                      isFromExpenseReport,
                      transactionPolicy,
                      delegateAccountID,
                      updatedTransaction,
                  ),
                  created: getServerAnchoredDBTime('', optimisticReportAction.created),
              }
            : undefined;

        const reportIDForTracking = iouReport?.reportID;
        const priorOptimisticTransactions = reportIDForTracking ? (optimisticTransactionsByReportID[reportIDForTracking] ?? {}) : {};
        const callerTransactionsForReport = reportIDForTracking ? (callerTransactionsByReportID[reportIDForTracking] ?? {}) : {};
        // Caller (snapshot) base + prior-iteration overrides on ID collision.
        const additionalTransactionsForFormula = {...callerTransactionsForReport, ...priorOptimisticTransactions};

        const {updatedMoneyRequestReport, isTotalIndeterminate} = getUpdatedMoneyRequestReportData(
            baseIouReport,
            updatedTransaction,
            transaction,
            isTransactionOnHold,
            transactionPolicy,
            getCurrencyDecimals,
            optimisticReportAction?.actorAccountID,
            transactionChanges,
            additionalTransactionsForFormula,
        );

        if (reportIDForTracking && updatedTransaction?.transactionID) {
            optimisticTransactionsByReportID[reportIDForTracking] = {
                ...priorOptimisticTransactions,
                [updatedTransaction.transactionID]: updatedTransaction,
            };
        }

        if (updatedMoneyRequestReport) {
            if (updatedMoneyRequestReport.reportID) {
                // Stamp the pending-total marker so later iterations on this report see the sticky-indeterminate state.
                optimisticReportsByID[updatedMoneyRequestReport.reportID] = isTotalIndeterminate
                    ? {
                          ...updatedMoneyRequestReport,
                          pendingFields: {...updatedMoneyRequestReport.pendingFields, total: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                      }
                    : updatedMoneyRequestReport;
            }
            optimisticData.push(
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`,
                    value: {...updatedMoneyRequestReport, ...(isTotalIndeterminate && {pendingFields: {total: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}})},
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport?.parentReportID}`,
                    value: getOutstandingChildRequest(updatedMoneyRequestReport),
                },
            );
            successData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`,
                value: {pendingAction: null, ...(isTotalIndeterminate && {pendingFields: {total: iouReport?.pendingFields?.total ?? null}})},
            });
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`,
                value: {...iouReport, ...(isTotalIndeterminate && {pendingFields: {total: iouReport?.pendingFields?.total ?? null}})},
            });
        }

        // Optimistic report action
        let backfilledCreatedActionID: string | undefined;
        if (transactionThreadReportID) {
            // Backfill a CREATED action for threads never opened locally so
            // MoneyRequestView renders and the skeleton doesn't loop offline.
            const threadReportActions = reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`] ?? {};
            const hasCreatedAction = Object.values(threadReportActions).some((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED);
            const optimisticCreatedValue: Record<string, Partial<OnyxTypes.ReportAction>> = {};
            if (!hasCreatedAction) {
                const optimisticCreatedAction = buildOptimisticCreatedReportAction({emailCreatingAction: CONST.REPORT.OWNER_EMAIL_FAKE});
                optimisticCreatedAction.pendingAction = null;
                backfilledCreatedActionID = optimisticCreatedAction.reportActionID;
                optimisticCreatedValue[optimisticCreatedAction.reportActionID] = optimisticCreatedAction;
            }

            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                value: {
                    ...optimisticCreatedValue,
                    [modifiedExpenseReportActionID]: {
                        ...optimisticReportAction,
                        reportActionID: modifiedExpenseReportActionID,
                    },
                },
            });
            if (splitAttendeesActionID && optimisticAttendeesReportAction) {
                attendeesOptimisticData.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                    value: {
                        [splitAttendeesActionID]: {
                            ...optimisticAttendeesReportAction,
                            reportActionID: splitAttendeesActionID,
                        },
                    },
                });
                attendeesSuccessData.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                    value: {[splitAttendeesActionID]: {pendingAction: null}},
                });
                attendeesFailureData.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                    value: {
                        [splitAttendeesActionID]: {
                            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                            errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericEditFailureMessage'),
                        },
                    },
                });
            }

            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`,
                value: {
                    // The user's own edit is read up to its last message, which is the attendees one when it is split off.
                    lastReadTime: optimisticAttendeesReportAction?.created ?? optimisticReportAction.created,
                    reportID: transactionThreadReportID,
                },
            });
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`,
                value: {
                    lastReadTime: transactionThread?.lastReadTime,
                },
            });
        }

        // Success data - clear pending fields
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: {
                pendingFields: clearedPendingFields,
            },
        });

        if (transactionThreadReportID) {
            successData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                value: {
                    [modifiedExpenseReportActionID]: {pendingAction: null},
                    // Remove the backfilled CREATED action so it doesn't duplicate one from OpenReport
                    ...(backfilledCreatedActionID ? {[backfilledCreatedActionID]: null} : {}),
                },
            });
        }

        // Failure data - revert transaction
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: {
                ...genericTransaction,
                pendingFields: clearedPendingFields,
                errorFields,
                // Clear the optimistically added transactionThreadReportID so it doesn't
                // persist after a failed request — the server never created this thread.
                ...(didCreateThreadInThisIteration && transactionThreadReportID ? {transactionThreadReportID: null} : {}),
            },
        });

        // Failure data - remove optimistic report action
        if (transactionThreadReportID) {
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                value: {
                    [modifiedExpenseReportActionID]: {
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                        errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericEditFailureMessage'),
                    },
                    ...(backfilledCreatedActionID ? {[backfilledCreatedActionID]: null} : {}),
                },
            });
        }

        // The other fields plus the report, thread and MODIFIED_EXPENSE updates that describe the whole edit.
        const sharedOnyxData: BulkEditWriteOnyxData = {
            optimisticData: [...optimisticData, ...snapshotOptimisticData],
            successData: [...successData, ...snapshotSuccessData],
            failureData: [...failureData, ...snapshotFailureData],
            ...(transactionThreadReportID && {
                bulkEditActionContext: {
                    actionID: modifiedExpenseReportActionID,
                    threadReportID: transactionThreadReportID,
                    parentReportID: iouReport?.reportID,
                    parentActionID: reportAction?.reportActionID,
                    isOptimisticThread,
                },
            }),
        };
        const attendeesOnyxData: BulkEditWriteOnyxData = {
            optimisticData: attendeesOptimisticData,
            successData: attendeesSuccessData,
            failureData: attendeesFailureData,
            // The attendees command's own action is reconciled like the generic one, so a thread seeded by an
            // earlier offline edit does not keep that action after the server answers with its own thread.
            ...(splitAttendeesActionID &&
                transactionThreadReportID && {
                    bulkEditActionContext: {
                        actionID: splitAttendeesActionID,
                        threadReportID: transactionThreadReportID,
                        parentReportID: iouReport?.reportID,
                        parentActionID: reportAction?.reportActionID,
                        isOptimisticThread,
                    },
                }),
        };

        if (hasGenericUpdates) {
            writeBulkEditMoneyRequest(
                {
                    transactionID,
                    reportActionID: modifiedExpenseReportActionID,
                    updates: JSON.stringify(updates),
                },
                sharedOnyxData,
            );
        }

        if (serializedAttendees) {
            writeBulkEditMoneyRequestAttendees(
                {
                    transactionID,
                    reportID: iouReport?.reportID,
                    // UpdateMoneyRequestAttendees does not create transaction threads. Only attach
                    // reportActionID when a real thread already exists (not one we just seeded locally).
                    // In a mixed edit that ID is the attendees command's own action, so the saved message
                    // replaces the optimistic one instead of landing next to it as a second message.
                    ...(attendeesRequestActionID ? {reportActionID: attendeesRequestActionID} : {}),
                    attendees: serializedAttendees,
                },
                // When attendees are the only change there is no UpdateMoneyRequest to carry the shared updates.
                hasGenericUpdates ? attendeesOnyxData : mergeBulkEditOnyxData(sharedOnyxData, attendeesOnyxData),
            );
        }
    }
    return updatedTransactionIDs;
}

type UpdateMultipleDraftMoneyRequestsParams = {
    /** The expenses being created, which are only drafts until the user confirms them */
    transactions: OnyxTypes.Transaction[];
    changes: TransactionChanges;
    /** Per-level tag edits from the bulk-edit draft, keyed by tag list index. */
    bulkEditTagChanges?: Record<string, string>;
    policy: OnyxEntry<OnyxTypes.Policy>;
    policyTags: OnyxEntry<OnyxTypes.PolicyTagLists>;
    iouType: IOUType | undefined;
    currentUserAccountID: number;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
};

/** Where the expenses of a bulk edit are being created, which decides the rules their fields follow */
type BulkEditDraftDestination = Pick<OnyxTypes.Transaction, 'bulkEditReportType' | 'bulkEditIOUType' | 'bulkEditIsNegativeAmountAllowed'>;

/** The tax code a draft should have after a bulk edit that didn't pick a rate. Returns undefined when the tax needs no update. */
function getDraftTaxCodeAfterBulkEdit(transaction: OnyxTypes.Transaction, changes: TransactionChanges, policy: OnyxEntry<OnyxTypes.Policy>) {
    if (!transaction.taxCode) {
        return undefined;
    }
    const isCurrencyChanged = !!changes.currency && changes.currency !== getCurrency(transaction);
    // A workspace has a separate default rate for foreign currencies, so a draft still on the old currency's default moves to the new one
    if (isCurrencyChanged && transaction.taxCode === getDefaultTaxCode(policy, transaction)) {
        return getDefaultTaxCode(policy, transaction, changes.currency) ?? transaction.taxCode;
    }
    return isCurrencyChanged || changes.amount !== undefined ? transaction.taxCode : undefined;
}

/**
 * Applies a bulk edit to expenses that are still being created. Each value goes through the same draft write as
 * picking it on the confirmation page, so it counts as the user's choice and SmartScan leaves it alone.
 */
function updateMultipleDraftMoneyRequests({
    transactions,
    changes,
    bulkEditTagChanges,
    policy,
    policyTags,
    iouType,
    currentUserAccountID,
    getCurrencyDecimals,
}: UpdateMultipleDraftMoneyRequestsParams) {
    const hasTagChanges = Object.keys(bulkEditTagChanges ?? {}).length > 0;
    const policyHasDependentTags = hasDependentTags(policy, policyTags);

    for (const transaction of transactions) {
        const {transactionID} = transaction;
        const shouldStopSmartscan = hasReceipt(transaction);

        if (changes.amount !== undefined) {
            setMoneyRequestAmount(transactionID, changes.amount, changes.currency ?? getCurrency(transaction));
        } else if (changes.currency) {
            setMoneyRequestCurrency(transactionID, changes.currency, false, true);
        }
        if (changes.amount !== undefined || changes.currency) {
            updateSplitSharesForNewTotal(transaction, iouType, changes.amount ?? transaction.amount, changes.currency ?? getCurrency(transaction), currentUserAccountID, getCurrencyDecimals);
        }
        if (changes.merchant) {
            setMoneyRequestMerchant(transactionID, changes.merchant, true, shouldStopSmartscan);
        }
        if (changes.comment) {
            setMoneyRequestDescription(transactionID, changes.comment, true, shouldStopSmartscan);
        }
        if (changes.created) {
            setMoneyRequestCreated(transactionID, changes.created, true, shouldStopSmartscan);
        }
        if (changes.category) {
            setMoneyRequestCategory(transactionID, changes.category, policy);
        }
        if (hasTagChanges) {
            // Rebuild from each expense's own tag so the levels the user didn't edit keep their values
            const tag = applyTagChanges(transaction.tag ?? '', bulkEditTagChanges ?? {}, {
                policyTags,
                hasDependentTags: policyHasDependentTags,
                hasMultipleTagLists: policy?.hasMultipleTagLists ?? false,
            });
            setMoneyRequestTag(transactionID, tag);
        }

        // The tax amount follows the amount and the currency's decimals, so it is worked out again when the rate, the amount or the currency changes
        const taxCode = changes.taxCode ?? getDraftTaxCodeAfterBulkEdit(transaction, changes, policy);
        const taxValue = taxCode ? getTaxValue(policy, transaction, taxCode) : undefined;
        if (taxCode && taxValue) {
            const amount = Math.abs(changes.amount ?? getAmount(transaction));
            const taxAmount = calculateTaxAmount(taxValue, amount, getCurrencyDecimals(changes.currency ?? getCurrency(transaction)));
            setMoneyRequestTaxRateValues(transactionID, {taxCode, taxValue, taxAmount: convertToBackendAmount(taxAmount)});
        }

        if (changes.billable !== undefined) {
            setMoneyRequestBillable(transactionID, changes.billable);
        }
        if (changes.reimbursable !== undefined) {
            setMoneyRequestReimbursable(transactionID, changes.reimbursable);
        }
        if (changes.attendees) {
            setMoneyRequestAttendees(transactionID, changes.attendees, true);
        }
        setDraftHasUserEdits(transactionID);
    }
}

/**
 * Initializes the bulk-edit draft transaction under one fixed placeholder ID.
 * We keep a single draft in Onyx to store the shared edits for a multi-select,
 * then apply those edits to each real transaction later. The placeholder ID is
 * just the storage key and never equals any actual transactionID.
 */
function initBulkEditDraftTransaction(selectedTransactionIDs: string[], bulkEditPolicyID?: string, draftDestination?: BulkEditDraftDestination) {
    Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID}`, {
        transactionID: CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID,
        selectedTransactionIDs,
        bulkEditPolicyID,
        ...draftDestination,
    });
}

/**
 * Clears the draft transaction used for bulk editing
 */
function clearBulkEditDraftTransaction() {
    Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID}`, null);
}

/**
 * Updates the draft transaction for bulk editing multiple expenses
 */
function updateBulkEditDraftTransaction(transactionChanges: NullishDeep<OnyxTypes.Transaction>) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID}`, transactionChanges);
}

export {updateMultipleMoneyRequests, updateMultipleDraftMoneyRequests, initBulkEditDraftTransaction, clearBulkEditDraftTransaction, updateBulkEditDraftTransaction};
