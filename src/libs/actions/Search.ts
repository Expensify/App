import type {FormOnyxValues} from '@components/Form/types';
import type {ContinueActionParams, PaymentMethod, PaymentMethodType} from '@components/KYCWall/types';
import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import type {TransactionListItemType, TransactionReportGroupListItemType} from '@components/Search/SearchList/ListItem/types';
import type {
    BankAccountMenuItem,
    BulkPaySelectionData,
    PaymentData,
    SearchFooterTotal,
    SearchQueryJSON,
    SearchQueryString,
    SelectedReports,
    SelectedTransactions,
} from '@components/Search/types';

import type {ConfirmSubmitReportViolationsOnProceed} from '@hooks/useConfirmSubmitViolations';
import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';
import type {ReportSubmitToPopoverOpenOptions} from '@hooks/useReportSubmitToPopover';

import {getExportLabelForConnection} from '@libs/AccountingUtils';
import {makeRequestWithSideEffects, read, waitForWrites, write} from '@libs/API';
import type {
    ExportSearchItemsToCSVParams,
    ExportSearchWithTemplateParams,
    OpenBulkChangeApproverPageParams,
    OpenSearchPageParams,
    OpenSearchTagFiltersPageParams,
    OpenSearchTagFiltersPageResponse,
    OpenSearchUserFiltersPageParams,
    OpenSearchUserFiltersPageResponse,
    QueueBulkMarkAsExportedParams,
    QueueExportSearchItemsToCSVParams,
    QueueExportSearchWithTemplateParams,
    ReportExportParams,
    SubmitReportParams,
} from '@libs/API/parameters';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {getCommandURL} from '@libs/ApiUtils';
import {shouldConfirmWiseQuoteBeforePaying} from '@libs/BankAccountUtils';
import deferModalPresentationAfterPopoverDismiss from '@libs/deferModalPresentationAfterPopoverDismiss';
import {getMicroSecondOnyxErrorWithTranslationKey, getSearchErrorMessage} from '@libs/ErrorUtils';
import fileDownload from '@libs/fileDownload';
import {getExportFileName} from '@libs/fileDownload/FileUtils';
import getTransactionFromTransactionListItem from '@libs/getTransactionFromTransactionListItem';
import HttpUtils from '@libs/HttpUtils';
import isTransactionGroupListItemType from '@libs/isTransactionGroupListItemType';
import Log from '@libs/Log';
import {markSearchSnapshotStale, releaseSearchSnapshot} from '@libs/Middleware/DiscardStaleSearchSnapshot';
import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import buildDownloadFormData from '@libs/Network/buildDownloadFormData';
import enhanceParameters from '@libs/Network/enhanceParameters';
import {isSupportAuthToken} from '@libs/Network/NetworkStore';
import {getIsOffline} from '@libs/NetworkState';
import {rand64} from '@libs/NumberUtils';
import {canPayOffline, getActivePaymentType, selectPartiallySetupBankAccount} from '@libs/PaymentUtils';
import {getLoginsFromOnyxUpdates} from '@libs/PersonalDetailsUtils';
import {canAccessPolicyBankAccount} from '@libs/PolicyPaymentUtils';
import {
    getAccountIDForSubmitManagerEmail,
    getSubmitReportManagerAccountID,
    getValidConnectedIntegration,
    hasDynamicExternalWorkflow,
    isAdminOfCardEnabledPolicy,
    isDelayedSubmissionEnabled,
    isSubmitAndClose,
    isSubmitPolicy,
} from '@libs/PolicyUtils';
import type {OptimisticExportIntegrationAction} from '@libs/ReportUtils';
import {
    buildOptimisticExportIntegrationAction,
    buildOptimisticIOUReportAction,
    buildOptimisticSubmittedReportAction,
    generateReportID,
    getParsedComment,
    getReportOrDraftReport,
    hasHeldExpenses,
    hasViolations as hasViolationsReportUtils,
    isArchivedReport,
    isExpenseReport,
    isIOUReport as isIOUReportUtil,
} from '@libs/ReportUtils';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {EXPENSE_REPORT_TODO_SEARCH_KEYS, getSearchColumnResizingID, isReportEntry, savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';
import {
    buildSearchQueryJSON,
    buildSearchQueryString,
    getFooterSelectionFromQuery,
    getSearchQueryError,
    isGroupBySupportedBySearch,
    isSearchRootParams,
    normalizeDatePresetsInQuery,
    serializeQueryJSONForBackend,
} from '@libs/SearchQueryUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';
import {cancelSpan, endSpan, startSpan} from '@libs/telemetry/activeSpans';
import {getSubmitBlockReason} from '@libs/TransactionUtils';
import type {SubmitBlockReason} from '@libs/TransactionUtils';
import type {AvatarSource} from '@libs/UserAvatarUtils';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {
    BankAccountList,
    BillingGraceEndPeriod,
    ExportTemplate,
    InsightsExclusionsSearchKey,
    InsightsSearchKey,
    InsightsSortOrderSearchKey,
    InsightsViolationStageSearchKey,
    IntroSelected,
    LastPaymentMethod,
    LastPaymentMethodType,
    OnyxInputOrEntry,
    Policy,
    Report,
    ReportAction,
    ReportActions,
    ReportNameValuePairs,
    ReportTransactionsAndViolationsByReportID,
    Rule,
    SaveSearch,
    SearchResults,
    SearchTagFilterItem,
    SearchUserFiltersState,
    Transaction,
    TransactionViolations,
} from '@src/types/onyx';
import type {ConnectionName} from '@src/types/onyx/Policy';
import type {AnyOnyxUpdate, OnyxData} from '@src/types/onyx/Request';
import type SearchFooterConversion from '@src/types/onyx/SearchFooterConversion';
import type {SearchResultDataType, SearchTransactionAction} from '@src/types/onyx/SearchResults';
import type Nullable from '@src/types/utils/Nullable';

import type {NullishDeep, OnyxCollection, OnyxEntry, OnyxUpdate} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {isCardStatementReportSelector} from '@selectors/ReportNameValuePairs';
import isEmpty from 'lodash/isEmpty';
import Onyx from 'react-native-onyx';

import type {RejectMoneyRequestData} from './IOU/RejectMoneyRequest';
import type AdditionalPayOnyxData from './IOU/types/AdditionalPayOnyxData';

import {buildBulkActionOnyxData} from './BulkAction';
import {markExportInitiatedLocally} from './Export';
import {payMoneyRequest} from './IOU/PayMoneyRequest';
import {prepareRejectMoneyRequestData, rejectExpenseReport, rejectMoneyRequest} from './IOU/RejectMoneyRequest';
import {approveMoneyRequest} from './IOU/ReportWorkflow';
import {isCurrencySupportedForGlobalReimbursement} from './Policy/Policy';
import {setOptimisticTransactionThread} from './Report';
import {saveLastSearchParams} from './ReportNavigation';
import {trackSearchSnapshotAccess} from './SearchSnapshotCache';

type OnyxSearchResponse = {
    data: SearchResults['data'];
    search: {
        offset: number;
        hasMoreResults: boolean;
    };
};

type TransactionPreviewData = {
    hasParentReport: boolean;
    hasParentReportAction: boolean;
    hasTransaction: boolean;
    hasTransactionThreadReport: boolean;
};

function shouldUseBackendDateSortFallback(sortBy: SearchQueryJSON['sortBy']): boolean {
    return sortBy === CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_USER_ID || sortBy === CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_PAYROLL_ID || sortBy === CONST.SEARCH.TABLE_COLUMNS.ORDER_DEAL_NUMBERS;
}

function getChatReportForSearchPay(chatReport: OnyxEntry<Report>, snapshotReport: Report, searchData?: SearchResultDataType): OnyxEntry<Report> {
    const chatReportID = snapshotReport.chatReportID ?? snapshotReport.parentReportID;
    const snapshotChatReport = chatReportID ? searchData?.[`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`] : undefined;

    return chatReport ?? snapshotChatReport ?? (chatReportID ? getReportOrDraftReport({reportID: chatReportID}) : undefined);
}

/**
 * Returns the chat report to pay with. When the chat isn't loaded, builds a fallback from the known IDs so the
 * payment isn't blocked; isFallbackChatReport tells payMoneyRequest to skip the optimistic chat updates.
 */
function getChatReportWithFallback(
    loadedChatReport: OnyxEntry<Report>,
    fallbackChatReportID: string | undefined,
    fallbackPolicyID: string | undefined,
): {chatReport: OnyxEntry<Report>; isFallbackChatReport: boolean} {
    if (loadedChatReport) {
        return {chatReport: loadedChatReport, isFallbackChatReport: false};
    }
    if (!fallbackChatReportID) {
        return {chatReport: undefined, isFallbackChatReport: false};
    }
    return {chatReport: {reportID: fallbackChatReportID, policyID: fallbackPolicyID}, isFallbackChatReport: true};
}

function getReportFromSearchSnapshot(reportID: string | undefined, searchData: SearchResultDataType | undefined, allReports: OnyxCollection<Report> | undefined): OnyxEntry<Report> {
    if (!reportID) {
        return undefined;
    }

    const snapshotReport = searchData?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
    // Prefer the search snapshot so payment targets match what the user selected on the search page.
    return snapshotReport ?? allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
}

function getReportActionsFromSearchSnapshot(
    reportID: string | undefined,
    searchData: SearchResultDataType | undefined,
    allReportActions: OnyxCollection<ReportActions>,
    shouldFillFromLiveCollection = false,
): OnyxEntry<ReportActions> {
    if (!reportID) {
        return undefined;
    }

    const key = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;

    if (shouldFillFromLiveCollection) {
        // The snapshot can hold only part of a report's actions, and none at all on grouped searches, so the live collection fills the gaps
        // for checks that need the whole history, while the snapshot still wins for the actions it has.
        return {...allReportActions?.[key], ...searchData?.[key]};
    }

    // Prefer the search snapshot so the actions match what the user selected on the search page, fall back to live report actions.
    return searchData?.[key] ?? allReportActions?.[key];
}

function getPolicyFromSearchSnapshot(policyID: string | undefined, searchData: SearchResultDataType | undefined, policies: OnyxCollection<Policy> | undefined): OnyxEntry<Policy> {
    if (!policyID) {
        return undefined;
    }

    const snapshotPolicy = searchData?.[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`];
    // Prefer live policy data so workspace settings are current; fall back to the search snapshot.
    return policies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`] ?? snapshotPolicy;
}

type ResolvedSearchPayPayment = {
    paymentType: ValueOf<typeof CONST.IOU.PAYMENT_TYPE>;
    paymentPolicyID?: string;
    payPolicy?: OnyxEntry<Policy>;
    methodID?: number;
};

function isStandardIOUPaymentType(rawPaymentMethod: string): rawPaymentMethod is ValueOf<typeof CONST.IOU.PAYMENT_TYPE> {
    for (const paymentType of Object.values(CONST.IOU.PAYMENT_TYPE)) {
        if (paymentType === rawPaymentMethod) {
            return true;
        }
    }
    return false;
}

/**
 * When the saved payment method is a workspace policy ID (pay via workspace), translate it to VBBA
 * and pass the policy ID separately so PayMoneyRequest receives a valid paymentMethodType.
 */
function resolveSearchPayPaymentMethod(
    rawPaymentMethod: string | undefined,
    searchData: SearchResultDataType | undefined,
    policies: OnyxCollection<Policy> | undefined,
): ResolvedSearchPayPayment | undefined {
    if (!rawPaymentMethod) {
        return undefined;
    }

    if (isStandardIOUPaymentType(rawPaymentMethod)) {
        return {
            paymentType: rawPaymentMethod,
        };
    }

    const workspacePolicy = getPolicyFromSearchSnapshot(rawPaymentMethod, searchData, policies);
    return {
        paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
        paymentPolicyID: rawPaymentMethod,
        payPolicy: workspacePolicy,
        methodID: workspacePolicy?.achAccount?.bankAccountID,
    };
}

type HandleActionButtonPressParams = {
    hash: number;
    item: TransactionListItemType | TransactionReportGroupListItemType;
    goToItem: () => void;
    policyID: string | undefined;
    snapshotReport: Report;
    snapshotPolicy: Policy;
    submitterLogin: string | undefined;
    policy: OnyxEntry<Policy>;
    lastPaymentMethod: OnyxEntry<LastPaymentMethod>;
    userBillingGracePeriodEnds: OnyxCollection<BillingGraceEndPeriod>;
    currentSearchKey?: SearchKey;
    isDelegateAccessRestricted?: boolean;
    onDelegateAccessRestricted?: () => void;
    isAccountLocked?: boolean;
    onAccountLocked?: () => void;
    personalPolicyID: string | undefined;
    ownerBillingGracePeriodEnd: OnyxEntry<number>;
    amountOwed: OnyxEntry<number>;
    onUndelete?: () => void | Promise<void>;
    onSubmitBlock?: (submitBlockReason: SubmitBlockReason, transactions: Transaction[]) => void;
    /** The report's transactions with live Onyx entries over the Search snapshot ones, so the SUBMIT block check sees current holds. Defaults to the item's transactions. */
    mergedReportTransactions?: Transaction[];
    /** Confirms any unacknowledged report violations before proceeding with the SUBMIT action. */
    confirmSubmitReportViolations: (onProceed: ConfirmSubmitReportViolationsOnProceed) => void | Promise<void>;
    /** Requires approval callers to confirm report violations before proceeding. */
    confirmApproveReportViolations: (onProceed: () => void) => void;
    openReportSubmitToPopover?: (options?: ReportSubmitToPopoverOpenOptions) => void;
    currentUserAccountID: number;
    currentUserLogin?: string;
    introSelected?: OnyxEntry<IntroSelected>;
    isASAPSubmitBetaEnabled: boolean;
    isWiseReimbursementsBetaEnabled: boolean;
    isSelfTourViewed?: boolean;
    activePolicy?: OnyxEntry<Policy>;
    chatReport?: OnyxEntry<Report>;
    chatReportPolicy?: OnyxEntry<Policy>;
    searchData?: SearchResultDataType;
    chatReportActions: OnyxEntry<ReportActions>;
    delegateAccountID: number | undefined;
    isTrackIntentUser: boolean | undefined;
    allViolations: OnyxCollection<TransactionViolations>;
    rules: OnyxCollection<Rule>;
    personalDetailsByLogins: PersonalDetailsByLogin;
    conciergeChat: OnyxEntry<Report>;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    bankAccountList: OnyxEntry<BankAccountList>;
};

function doesSearchActionUsePressTimeInputs(action: SearchTransactionAction | undefined) {
    return action === CONST.SEARCH.ACTION_TYPES.PAY || action === CONST.SEARCH.ACTION_TYPES.APPROVE || action === CONST.SEARCH.ACTION_TYPES.SUBMIT;
}

function handleActionButtonPress({
    hash,
    item,
    goToItem,
    policyID,
    snapshotReport,
    snapshotPolicy,
    submitterLogin,
    policy,
    lastPaymentMethod,
    userBillingGracePeriodEnds,
    currentSearchKey,
    isDelegateAccessRestricted,
    onDelegateAccessRestricted,
    isAccountLocked,
    onAccountLocked,
    personalPolicyID,
    ownerBillingGracePeriodEnd,
    amountOwed,
    onUndelete,
    onSubmitBlock,
    mergedReportTransactions,
    confirmSubmitReportViolations,
    confirmApproveReportViolations,
    currentUserAccountID,
    openReportSubmitToPopover,
    currentUserLogin,
    introSelected,
    isASAPSubmitBetaEnabled,
    isWiseReimbursementsBetaEnabled,
    isSelfTourViewed,
    activePolicy,
    chatReport,
    chatReportPolicy,
    searchData,
    chatReportActions,
    delegateAccountID,
    isTrackIntentUser,
    allViolations,
    rules,
    personalDetailsByLogins,
    conciergeChat,
    getCurrencyDecimals,
    bankAccountList,
}: HandleActionButtonPressParams) {
    // The transactionIDList is needed to handle actions taken on `status:""` where transactions on single expense reports can be approved/paid.
    // We need the transactionID to display the loading indicator for that list item's action.
    const allReportTransactions = (isTransactionGroupListItemType(item) ? item.transactions : [item]) as Transaction[];
    const hasHeldExpense = hasHeldExpenses(allReportTransactions);

    if (hasHeldExpense && item.action !== CONST.SEARCH.ACTION_TYPES.SUBMIT && item.action !== CONST.SEARCH.ACTION_TYPES.UNDELETE) {
        goToItem();
        return;
    }

    switch (item.action) {
        case CONST.SEARCH.ACTION_TYPES.PAY:
            if (isDelegateAccessRestricted) {
                onDelegateAccessRestricted?.();
                return;
            }
            if (snapshotReport.policyID && shouldRestrictUserBillableActions(policy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserAccountID)) {
                Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(snapshotReport.policyID));
                return;
            }
            getPayActionCallback({
                hash,
                item,
                goToItem,
                policyID,
                snapshotReport,
                snapshotPolicy,
                lastPaymentMethod,
                currentSearchKey,
                personalPolicyID,
                currentUserAccountID,
                currentUserLogin,
                introSelected,
                isASAPSubmitBetaEnabled,
                isWiseReimbursementsBetaEnabled,
                isSelfTourViewed,
                activePolicy,
                chatReport,
                chatReportPolicy,
                userBillingGracePeriodEnds,
                ownerBillingGracePeriodEnd,
                amountOwed,
                policy,
                searchData,
                chatReportActions,
                delegateAccountID,
                isTrackIntentUser,
                conciergeChat,
                getCurrencyDecimals,
                rules,
                personalDetailsByLogins,
                bankAccountList,
                iouReportTransactions: allReportTransactions,
            });
            return;
        case CONST.SEARCH.ACTION_TYPES.APPROVE:
            if (isDelegateAccessRestricted) {
                onDelegateAccessRestricted?.();
                return;
            }
            if (isAccountLocked) {
                onAccountLocked?.();
                return;
            }
            if (snapshotReport.policyID && shouldRestrictUserBillableActions(policy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserAccountID)) {
                Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(snapshotReport.policyID));
                return;
            }
            confirmApproveReportViolations(() =>
                getApproveActionCallback({
                    hash,
                    item,
                    snapshotReport,
                    snapshotPolicy,
                    policy,
                    currentSearchKey,
                    currentUserAccountID,
                    currentUserLogin,
                    isASAPSubmitBetaEnabled,
                    userBillingGracePeriodEnds,
                    ownerBillingGracePeriodEnd,
                    amountOwed,
                    delegateAccountID,
                    isTrackIntentUser,
                    ownerLogin: submitterLogin,
                    allViolations,
                    rules,
                    getCurrencyDecimals,
                    iouReportTransactions: allReportTransactions,
                    personalDetailsByLogins,
                    isChatReportArchived: isArchivedReport(searchData?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${snapshotReport.chatReportID}`]),
                }),
            );
            return;
        case CONST.SEARCH.ACTION_TYPES.SUBMIT: {
            if (snapshotReport.policyID && shouldRestrictUserBillableActions(policy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserAccountID)) {
                Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(snapshotReport.policyID));
                return;
            }
            const reportTransactions = mergedReportTransactions ?? allReportTransactions;
            const submitBlockReason = getSubmitBlockReason(
                reportTransactions,
                isCardStatementReportSelector(searchData?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${snapshotReport.reportID}`]),
            );
            if (submitBlockReason) {
                onSubmitBlock?.(submitBlockReason, reportTransactions);
                return;
            }
            const policyForSubmit = policy ?? snapshotPolicy;
            if (isSubmitPolicy(policyForSubmit) && openReportSubmitToPopover) {
                confirmSubmitReportViolations((shouldResolveViolations) => {
                    openReportSubmitToPopover({
                        shouldResolveAcknowledgedViolations: shouldResolveViolations,
                        onSubmitWithManagerEmail: (managerEmail, managerAccountID, shouldResolveAcknowledgedViolations) => {
                            submitMoneyRequestOnSearch({
                                hash,
                                reportList: [snapshotReport],
                                policy: [policyForSubmit],
                                submitterLogin,
                                getCurrencyDecimals,
                                rules,
                                personalDetailsByLogins,
                                currentSearchKey,
                                managerEmail,
                                managerAccountID,
                                currentUserAccountID,
                                delegateAccountID,
                                shouldResolveAcknowledgedViolations,
                            });
                        },
                    });
                });
                return;
            }
            confirmSubmitReportViolations((shouldResolveAcknowledgedViolations) => {
                submitMoneyRequestOnSearch({
                    hash,
                    reportList: [snapshotReport],
                    policy: [policyForSubmit],
                    submitterLogin,
                    getCurrencyDecimals,
                    rules,
                    personalDetailsByLogins,
                    currentSearchKey,
                    currentUserAccountID,
                    delegateAccountID,
                    shouldResolveAcknowledgedViolations,
                });
            });
            return;
        }
        case CONST.SEARCH.ACTION_TYPES.EXPORT_TO_ACCOUNTING: {
            if (!item) {
                return;
            }

            const exportPolicy = snapshotPolicy ?? {};
            const connectedIntegration = getValidConnectedIntegration(exportPolicy);

            if (!connectedIntegration) {
                Log.info('[SearchExport] Dropping export to accounting: policy has no valid connected integration', false, {reportID: item?.reportID, policyID});
                return;
            }

            if (!item?.reportID) {
                Log.info('[SearchExport] Dropping export to accounting: item has no reportID');
                return;
            }

            exportToIntegrationOnSearch(hash, [item.reportID], connectedIntegration, exportPolicy, currentSearchKey);
            return;
        }
        case CONST.SEARCH.ACTION_TYPES.UNDELETE:
            onUndelete?.();
            return;
        default:
            goToItem();
    }
}

function getLastPolicyBankAccountID(
    policyID: string | undefined,
    lastPaymentMethods: OnyxEntry<LastPaymentMethod>,
    reportType: keyof LastPaymentMethodType = 'lastUsed',
): number | undefined {
    if (!policyID) {
        return undefined;
    }
    const lastPolicyPaymentMethod = lastPaymentMethods?.[policyID];
    const paymentInformation = typeof lastPolicyPaymentMethod === 'string' ? undefined : lastPolicyPaymentMethod?.[reportType];
    return typeof paymentInformation === 'string' ? undefined : paymentInformation?.bankAccountID;
}

function getLastPolicyPaymentMethod(
    policyID: string | undefined,
    personalPolicyID: string | undefined,
    lastPaymentMethods: OnyxEntry<LastPaymentMethod>,
    reportType: keyof LastPaymentMethodType = 'lastUsed',
    isIOUReport?: boolean,
): string | undefined {
    if (!policyID) {
        return undefined;
    }

    const lastPolicyPaymentMethod = lastPaymentMethods?.[policyID] ?? (isIOUReport && personalPolicyID ? lastPaymentMethods?.[personalPolicyID] : undefined);
    const paymentInformation = typeof lastPolicyPaymentMethod === 'string' ? undefined : lastPolicyPaymentMethod?.[reportType];
    const paymentInformationName = typeof paymentInformation === 'string' ? undefined : paymentInformation?.name;
    return typeof lastPolicyPaymentMethod === 'string' ? lastPolicyPaymentMethod : paymentInformationName;
}

function getReportType(report: OnyxInputOrEntry<Report> | SelectedReports) {
    if (isIOUReportUtil(report?.reportID)) {
        return CONST.REPORT.TYPE.IOU;
    }

    if (report?.type === CONST.REPORT.TYPE.INVOICE) {
        return CONST.REPORT.TYPE.INVOICE;
    }

    if (isExpenseReport(report?.reportID)) {
        return CONST.REPORT.TYPE.EXPENSE;
    }

    return undefined;
}

function getSearchActionOnyxData(hash: number, reportID: string, currentSearchKey?: SearchKey, snapshotRemovalKeys?: SearchKey[]): AdditionalPayOnyxData {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE | typeof ONYXKEYS.COLLECTION.SNAPSHOT | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`,
            value: {isActionLoading: true},
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE | typeof ONYXKEYS.COLLECTION.SNAPSHOT | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`,
            value: {isActionLoading: false},
        },
    ];

    if (currentSearchKey && snapshotRemovalKeys?.includes(currentSearchKey)) {
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`,
            value: {data: {[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]: null}},
        });
    }

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE | typeof ONYXKEYS.COLLECTION.SNAPSHOT | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`,
            value: {isActionLoading: false},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
            },
        },
    ];

    return {optimisticData, successData, failureData};
}

function getSearchPayOnyxData(hash: number, reportID: string, currentSearchKey?: SearchKey): AdditionalPayOnyxData {
    return getSearchActionOnyxData(hash, reportID, currentSearchKey, [CONST.SEARCH.SEARCH_KEYS.PAY, CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]);
}

function getSearchApproveOnyxData(hash: number, reportID: string, currentSearchKey?: SearchKey): AdditionalPayOnyxData {
    return getSearchActionOnyxData(hash, reportID, currentSearchKey, [
        CONST.SEARCH.SEARCH_KEYS.APPROVE,
        CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE,
        CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CASH,
        CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CARD,
    ]);
}

// An unapproved report goes back to submitted, so it no longer belongs in the lists of reports waiting to be paid or exported.
// Search rows render from the snapshot, so a report shown there is moved to submitted too, which keeps the row and its actions current while the request is queued offline.
function getSearchUnapproveOnyxData(hash: number, reportID: string, snapshotReport: OnyxEntry<Report>, currentSearchKey?: SearchKey): AdditionalPayOnyxData {
    const searchActionOnyxData = getSearchActionOnyxData(hash, reportID, currentSearchKey, [
        CONST.SEARCH.SEARCH_KEYS.PAY,
        CONST.SEARCH.SEARCH_KEYS.BILLS_PAY,
        CONST.SEARCH.SEARCH_KEYS.EXPORT,
    ]);
    if (!snapshotReport) {
        return searchActionOnyxData;
    }

    const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${reportID}` as const;
    const optimisticSnapshotData: NullishDeep<SearchResultDataType> = {};
    optimisticSnapshotData[reportKey] = {stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED};
    const failureSnapshotData: NullishDeep<SearchResultDataType> = {};
    failureSnapshotData[reportKey] = {stateNum: snapshotReport.stateNum ?? null, statusNum: snapshotReport.statusNum ?? null};

    return {
        optimisticData: [
            ...(searchActionOnyxData.optimisticData ?? []),
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`,
                value: {data: optimisticSnapshotData},
            },
        ],
        successData: searchActionOnyxData.successData,
        failureData: [
            ...(searchActionOnyxData.failureData ?? []),
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`,
                value: {data: failureSnapshotData},
            },
        ],
    };
}

type GetPayActionCallbackParams = {
    hash: number;
    item: TransactionListItemType | TransactionReportGroupListItemType;
    goToItem: () => void;
    policyID: string | undefined;
    snapshotReport: Report;
    snapshotPolicy: Policy;
    lastPaymentMethod: OnyxEntry<LastPaymentMethod>;
    currentSearchKey: SearchKey | undefined;
    personalPolicyID: string | undefined;
    currentUserAccountID?: number;
    currentUserLogin?: string;
    introSelected?: OnyxEntry<IntroSelected>;
    isASAPSubmitBetaEnabled: boolean;
    isWiseReimbursementsBetaEnabled: boolean;
    isSelfTourViewed?: boolean;
    activePolicy?: OnyxEntry<Policy>;
    chatReport?: OnyxEntry<Report>;
    chatReportPolicy?: OnyxEntry<Policy>;
    userBillingGracePeriodEnds: OnyxCollection<BillingGraceEndPeriod>;
    ownerBillingGracePeriodEnd: OnyxEntry<number>;
    amountOwed: OnyxEntry<number>;
    policy: OnyxEntry<Policy>;
    searchData?: SearchResultDataType;
    chatReportActions: OnyxEntry<ReportActions>;
    delegateAccountID: number | undefined;
    isTrackIntentUser: boolean | undefined;
    conciergeChat: OnyxEntry<Report>;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    rules: OnyxCollection<Rule>;
    personalDetailsByLogins: PersonalDetailsByLogin;
    bankAccountList: OnyxEntry<BankAccountList>;
    iouReportTransactions: Transaction[];
};

function getPayActionCallback({
    hash,
    item,
    goToItem,
    policyID,
    snapshotReport,
    snapshotPolicy,
    lastPaymentMethod,
    currentSearchKey,
    personalPolicyID,
    currentUserAccountID,
    currentUserLogin,
    introSelected,
    isASAPSubmitBetaEnabled,
    isWiseReimbursementsBetaEnabled,
    isSelfTourViewed,
    activePolicy,
    chatReport,
    chatReportPolicy,
    userBillingGracePeriodEnds,
    ownerBillingGracePeriodEnd,
    amountOwed,
    policy,
    searchData,
    chatReportActions,
    delegateAccountID,
    isTrackIntentUser,
    conciergeChat,
    getCurrencyDecimals,
    rules,
    bankAccountList,
    iouReportTransactions,
    personalDetailsByLogins,
}: GetPayActionCallbackParams) {
    if (!item.reportID) {
        Log.info('[SearchPay] Dropping row pay: item has no reportID');
        return;
    }
    const lastPolicyPaymentMethod = getLastPolicyPaymentMethod(policyID, personalPolicyID, lastPaymentMethod, getReportType(snapshotReport));

    if (!lastPolicyPaymentMethod || !isStandardIOUPaymentType(lastPolicyPaymentMethod)) {
        goToItem();
        return;
    }

    const paymentPolicy = snapshotPolicy ?? policy;

    if (lastPolicyPaymentMethod !== CONST.IOU.PAYMENT_TYPE.ELSEWHERE) {
        // One-tap pay here always funds the payment from the workspace bank account, so it's only valid for someone the
        // account is actually shared with. Anyone else has to pay from an account of their own, so open the report and let
        // them pick it instead of silently paying with (and reporting) the workspace one.
        if (!canAccessPolicyBankAccount(paymentPolicy, bankAccountList)) {
            goToItem();
            return;
        }
    }

    const chatReportForPayment = getChatReportForSearchPay(chatReport, snapshotReport, searchData);
    if (!chatReportForPayment) {
        goToItem();
        return;
    }

    const chatReportPolicyForPayment = chatReportPolicy ?? getPolicyFromSearchSnapshot(chatReportForPayment.policyID, searchData, undefined);
    const methodID = lastPolicyPaymentMethod === CONST.IOU.PAYMENT_TYPE.VBBA ? paymentPolicy?.achAccount?.bankAccountID : undefined;

    // One-tap pay can't show the Wise quote, so the report opens and the admin pays from there
    if (
        shouldConfirmWiseQuoteBeforePaying({
            paymentType: lastPolicyPaymentMethod,
            methodID,
            bankAccountList,
            isWiseReimbursementsBetaEnabled,
            iouReport: snapshotReport,
            policy: paymentPolicy,
        })
    ) {
        goToItem();
        return;
    }

    payMoneyRequest({
        bankAccountList,
        paymentType: lastPolicyPaymentMethod,
        chatReport: chatReportForPayment,
        isChatIOUReportArchived: isArchivedReport(searchData?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${chatReportForPayment.reportID}`]),
        iouReport: snapshotReport,
        iouReportTransactions,
        introSelected,
        currentUserAccountID: currentUserAccountID ?? CONST.DEFAULT_NUMBER_ID,
        currentUserLogin: currentUserLogin ?? '',
        activePolicy,
        policy: paymentPolicy,
        chatReportPolicy: chatReportPolicyForPayment,
        isASAPSubmitBetaEnabled,
        isSelfTourViewed,
        userBillingGracePeriodEnds,
        amountOwed,
        ownerBillingGracePeriodEnd,
        methodID,
        isWiseReimbursementsBetaEnabled,
        additionalOnyxData: getSearchPayOnyxData(hash, item.reportID, currentSearchKey),
        chatReportActions,
        delegateAccountID,
        isTrackIntentUser,
        conciergeChat,
        getCurrencyDecimals,
        rules,
        personalDetailsByLogins,
    });
}

type GetApproveActionCallbackParams = {
    hash: number;
    item: TransactionListItemType | TransactionReportGroupListItemType;
    snapshotReport: Report;
    snapshotPolicy: Policy;
    policy: OnyxEntry<Policy>;
    currentSearchKey: SearchKey | undefined;
    currentUserAccountID: number;
    currentUserLogin?: string;
    isASAPSubmitBetaEnabled: boolean;
    userBillingGracePeriodEnds: OnyxCollection<BillingGraceEndPeriod>;
    ownerBillingGracePeriodEnd: OnyxEntry<number>;
    amountOwed: OnyxEntry<number>;
    delegateAccountID: number | undefined;
    isTrackIntentUser: boolean | undefined;
    ownerLogin: string | undefined;
    allViolations: OnyxCollection<TransactionViolations>;
    rules: OnyxCollection<Rule>;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    iouReportTransactions: Transaction[];
    personalDetailsByLogins: PersonalDetailsByLogin;
    isChatReportArchived: boolean;
};

function getApproveActionCallback({
    hash,
    item,
    snapshotReport,
    snapshotPolicy,
    policy,
    currentSearchKey,
    currentUserAccountID,
    currentUserLogin,
    isASAPSubmitBetaEnabled,
    userBillingGracePeriodEnds,
    ownerBillingGracePeriodEnd,
    amountOwed,
    delegateAccountID,
    isTrackIntentUser,
    ownerLogin,
    allViolations,
    rules,
    getCurrencyDecimals,
    iouReportTransactions,
    personalDetailsByLogins,
    isChatReportArchived,
}: GetApproveActionCallbackParams) {
    if (!item.reportID) {
        return;
    }

    const reportPolicy = policy ?? snapshotPolicy;
    const hasViolations = hasViolationsReportUtils(item.reportID, allViolations, currentUserAccountID, currentUserLogin ?? '');

    approveMoneyRequest({
        expenseReport: snapshotReport,
        expenseReportTransactions: iouReportTransactions,
        expenseReportPolicy: reportPolicy,
        rules,
        currentUserAccountIDParam: currentUserAccountID,
        currentUserEmailParam: currentUserLogin ?? '',
        hasViolations,
        isASAPSubmitBetaEnabled,
        userBillingGracePeriodEnds,
        amountOwed,
        ownerBillingGracePeriodEnd,
        ownerLogin,
        delegateAccountID,
        full: true,
        additionalOnyxData: getSearchApproveOnyxData(hash, item.reportID, currentSearchKey),
        isTrackIntentUser,
        getCurrencyDecimals,
        allTransactionViolations: allViolations,
        personalDetailsByLogins,
        isChatReportArchived,
    });
}

function getOnyxLoadingData(
    hash: number,
    queryJSON?: Readonly<SearchQueryJSON>,
    offset?: number,
    isSearchAPI = false,
    shouldCalculateTotals?: boolean,
    shouldShowLoading = true,
): OnyxData<typeof ONYXKEYS.COLLECTION.SNAPSHOT> {
    const shouldClearTotals = isSearchAPI && shouldCalculateTotals === false && offset === 0;

    // `search.state` tracks the lifecycle of a real search request (identified by its queryJSON): it starts as
    // `loading` optimistically and is resolved to `loaded` by finallyData. handlePreventSearchAPI
    // reuses this helper as a UI-only loading toggle with no query, so it must stay out of
    // the state machine. Otherwise it would strand `state: loading` with no terminal write to clear it.
    const isSearchRequest = isSearchAPI && !!queryJSON;
    const type = queryJSON?.type;

    // Record the query string on the snapshot itself so IOU optimistic updates can later apply to every loaded
    // snapshot whose query matches. Living on the snapshot means it is evicted together with it. It is written
    // optimistically so snapshots first opened offline carry it, and again in finallyData because the SEARCH
    // response can replace `snapshot.search`.
    const inputQuery = isSearchRequest ? queryJSON.inputQuery : undefined;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`,
            value: {
                search: {
                    ...(isSearchAPI && shouldShowLoading && {isLoading: true}),
                    ...(isSearchRequest && {state: CONST.SEARCH.SNAPSHOT_STATE.LOADING}),
                    ...(inputQuery && {inputQuery}),
                    ...(offset !== undefined ? {offset} : {}),
                    ...(shouldClearTotals ? {count: null, reportCount: null, total: null, currency: null} : {}),
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`,
            value: {
                errors: null,
                // The code explains the errors it was stored with, so the two have to be cleared together.
                search: {responseJsonCode: null, errorTranslationKey: null},
            },
        },
    ];

    // finallyData runs for every HTTP response, including 460 responses that deliberately skip failureData.
    // It owns the terminal request state, while failureData separately records whether the request failed.
    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`,
            value: {
                search: {
                    ...(isSearchAPI && {isLoading: false}),
                    ...(isSearchRequest && {state: CONST.SEARCH.SNAPSHOT_STATE.LOADED, type, hash}),
                    ...(inputQuery && {inputQuery}),
                },
            },
        },
    ];

    // Deliberately leaves `data` in place: `errors` already records the failure and the Search view early-returns on it.
    // Deleting the results too cost every consumer its last known data, and the snapshot is the only copy that survives a reload.
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`,
            value: {
                search: {
                    type,
                    ...(isSearchAPI && {isLoading: false}),
                    ...(isSearchRequest && {hash}),
                },
                errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
            },
        },
    ];

    return {optimisticData, finallyData, failureData};
}

function saveSearch({id, queryJSON, newName}: {id: string; queryJSON: Readonly<SearchQueryJSON>; newName?: string}) {
    const normalizedQuery = normalizeDatePresetsInQuery(queryJSON.inputQuery);
    const savedQueryJSON = normalizedQuery === queryJSON.inputQuery ? queryJSON : (buildSearchQueryJSON(normalizedQuery) ?? queryJSON);
    const saveSearchName = newName ?? savedQueryJSON?.inputQuery ?? '';
    const jsonQuery = JSON.stringify(savedQueryJSON);

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.SAVED_SEARCHES>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.SAVED_SEARCHES}`,
            value: {
                [id]: {
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    name: saveSearchName,
                    query: savedQueryJSON.inputQuery,
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.SAVED_SEARCHES>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.SAVED_SEARCHES}`,
            value: {
                [id]: null,
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.SAVED_SEARCHES>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.SAVED_SEARCHES}`,
            value: {
                [id]: {
                    pendingAction: null,
                },
            },
        },
    ];
    write(WRITE_COMMANDS.SAVE_SEARCH, {jsonQuery, savedSearchID: id, newName: saveSearchName}, {optimisticData, failureData, successData});
}

/** The query of the saved search that is seeded as "My expenses" */
function getMyExpensesSeedQuery(currentUserAccountID: number) {
    return `type:expense from:${currentUserAccountID}`;
}

/** The ID the seeded "My expenses" saved search is stored under, which is the hash of its query */
function getMyExpensesSeedSavedSearchID(currentUserAccountID: number) {
    const queryJSON = buildSearchQueryJSON(getMyExpensesSeedQuery(currentUserAccountID));
    return queryJSON ? String(queryJSON.hash) : undefined;
}

function markMyExpensesSearchAsSeeded() {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_HAS_SEEDED_MY_EXPENSES_SEARCH>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.NVP_HAS_SEEDED_MY_EXPENSES_SEARCH,
            value: true,
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_HAS_SEEDED_MY_EXPENSES_SEARCH>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.NVP_HAS_SEEDED_MY_EXPENSES_SEARCH,
            value: false,
        },
    ];

    // SaveSearch only persists this flag for the English name. The backend NVP name has no nvp_ prefix.
    write(WRITE_COMMANDS.SET_NAME_VALUE_PAIR, {name: 'hasSeededMyExpensesSearch', value: true}, {optimisticData, failureData});
}

function seedMyExpensesSearch(currentUserAccountID: number, searchName: string, savedSearches: OnyxEntry<SaveSearch>) {
    const queryJSON = buildSearchQueryJSON(getMyExpensesSeedQuery(currentUserAccountID));
    if (!queryJSON) {
        return;
    }

    if (savedSearches?.[queryJSON.hash]) {
        markMyExpensesSearchAsSeeded();
        return;
    }

    const jsonQuery = JSON.stringify(queryJSON);

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.SAVED_SEARCHES>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.SAVED_SEARCHES,
            value: {
                [queryJSON.hash]: {
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    name: searchName,
                    query: queryJSON.inputQuery,
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.SAVED_SEARCHES | typeof ONYXKEYS.NVP_HAS_SEEDED_MY_EXPENSES_SEARCH>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.SAVED_SEARCHES,
            value: {
                [queryJSON.hash]: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.NVP_HAS_SEEDED_MY_EXPENSES_SEARCH,
            value: false,
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.SAVED_SEARCHES>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.SAVED_SEARCHES,
            value: {
                [queryJSON.hash]: {
                    pendingAction: null,
                },
            },
        },
    ];

    write(WRITE_COMMANDS.SAVE_SEARCH, {jsonQuery, savedSearchID: queryJSON.hash.toString(), newName: searchName}, {optimisticData, failureData, successData});
    markMyExpensesSearchAsSeeded();
}

/** Stores the query a Spend tab or Insights dashboard reopens with, for changes that make no request that would save it. */
function saveSearchFilters(searchKey: SearchKey | InsightsSearchKey | InsightsExclusionsSearchKey | InsightsViolationStageSearchKey | InsightsSortOrderSearchKey, query: SearchQueryString) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.SEARCH_FILTERS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.SEARCH_FILTERS,
            value: {[searchKey]: {query}},
        },
    ];

    write(WRITE_COMMANDS.SAVE_SEARCH_FILTERS, {jsonQuery: JSON.stringify({searchKey, inputQuery: query})}, {optimisticData});
}

function deleteSavedSearch(savedSearchID: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.SAVED_SEARCHES>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.SAVED_SEARCHES,
            value: {
                [savedSearchID]: {
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                },
            },
        },
    ];
    const searchKey = savedSearchIDToSearchKey(savedSearchID);
    // The saved query may have been edited across data types, and each type keeps its own widths.
    const tableColumnWidths = Object.fromEntries(Object.values(CONST.SEARCH.DATA_TYPES).map((type) => [getSearchColumnResizingID(type, searchKey), null]));
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.SAVED_SEARCHES | typeof ONYXKEYS.SEARCH_FILTERS | typeof ONYXKEYS.TABLE_COLUMN_WIDTHS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.SAVED_SEARCHES,
            value: {
                [savedSearchID]: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.SEARCH_FILTERS,
            value: {
                [searchKey]: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.TABLE_COLUMN_WIDTHS,
            value: tableColumnWidths,
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.SAVED_SEARCHES>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.SAVED_SEARCHES,
            value: {
                [savedSearchID]: {
                    pendingAction: null,
                },
            },
        },
    ];

    write(WRITE_COMMANDS.DELETE_SAVED_SEARCH, {savedSearchID}, {optimisticData, failureData, successData});
}

/**
 * @param hashWithStaleError Snapshot hash whose stored failure should be dropped as the page opens. A failed request
 * leaves the snapshot errored and terminal, which reads as resolved, so nothing requests the query again.
 */
function openSearchPage(params?: OpenSearchPageParams, hashWithStaleError?: number) {
    const apiParams = {
        includePartiallySetupBankAccounts: params?.includePartiallySetupBankAccounts ?? true,
        includeLockedBankAccounts: params?.includeLockedBankAccounts ?? true,
    };

    // Only a successful read marks the data fresh, so a failed one is requested again.
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA,
            value: true,
        },
    ];

    // A failure lets a card tab fall back to cached feed data while leaving the next focus free to retry.
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA,
            value: false,
        },
    ];

    if (hashWithStaleError === undefined) {
        read(READ_COMMANDS.OPEN_SEARCH_PAGE, apiParams, {successData, failureData});
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hashWithStaleError}`,
            value: {
                errors: null,
                // Clear the terminal state with the failure so the snapshot can be requested again.
                search: {state: null, responseJsonCode: null, errorTranslationKey: null},
            },
        },
    ];

    read(READ_COMMANDS.OPEN_SEARCH_PAGE, apiParams, {optimisticData, successData, failureData});
}

function openSearchCardFiltersPage() {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.RAM_ONLY_IS_LOADING_SEARCH_FILTERS_CARD_DATA>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.RAM_ONLY_IS_LOADING_SEARCH_FILTERS_CARD_DATA,
            value: true,
        },
    ];

    // Set on success only. On `finallyData` a failed request would pass for a complete list.
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.IS_SEARCH_FILTERS_CARD_DATA_LOADED>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.IS_SEARCH_FILTERS_CARD_DATA_LOADED,
            value: true,
        },
    ];

    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.RAM_ONLY_IS_LOADING_SEARCH_FILTERS_CARD_DATA>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.RAM_ONLY_IS_LOADING_SEARCH_FILTERS_CARD_DATA,
            value: false,
        },
    ];

    read(READ_COMMANDS.OPEN_SEARCH_CARD_FILTERS_PAGE, null, {optimisticData, successData, finallyData});
}

type ParseExpenseFiltersResult = {success: true; searchURL: string; humanReadableSummary: string} | {success: false; message: string};

function parseExpenseFilters(nlQuery: string, policyID?: string): Promise<ParseExpenseFiltersResult | undefined> {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    return makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.PARSE_EXPENSE_FILTERS, {nlQuery, policyID, today}).then((response) => {
        if (response?.success === true && response.searchURL) {
            return {success: true, searchURL: response.searchURL, humanReadableSummary: response.humanReadableSummary ?? ''} as const;
        }
        return {success: false, message: response?.message ?? ''} as const;
    });
}

function openSearchCategoryFiltersPage() {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.RAM_ONLY_IS_LOADING_SEARCH_FILTERS_CATEGORY_DATA>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.RAM_ONLY_IS_LOADING_SEARCH_FILTERS_CATEGORY_DATA,
            value: true,
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.IS_SEARCH_FILTERS_CATEGORY_DATA_LOADED>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.IS_SEARCH_FILTERS_CATEGORY_DATA_LOADED,
            value: true,
        },
    ];

    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.RAM_ONLY_IS_LOADING_SEARCH_FILTERS_CATEGORY_DATA>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.RAM_ONLY_IS_LOADING_SEARCH_FILTERS_CATEGORY_DATA,
            value: false,
        },
    ];

    read(READ_COMMANDS.OPEN_SEARCH_CATEGORY_FILTERS_PAGE, null, {optimisticData, successData, finallyData});
}

const ALL_POLICY_IDS_KEY = 'all';

/**
 * Fetches a page of tag filter search results from the server.
 * Returns pagination metadata (hasMore, nextCursor) for infinite scroll.
 * A new search passes `shouldCancelPendingRequests` so a superseded in-flight request cannot overwrite the fresh results.
 * `currentResults` is the already-loaded tag list, used to append the next page when a cursor is passed.
 */
function openSearchTagFiltersPage(
    params: OpenSearchTagFiltersPageParams,
    shouldCancelPendingRequests = false,
    currentResults: SearchTagFilterItem[] = [],
): Promise<{hasMore: boolean; nextCursor: string; tags?: SearchTagFilterItem[]}> {
    if (shouldCancelPendingRequests) {
        HttpUtils.cancelPendingRequests(SIDE_EFFECT_REQUEST_COMMANDS.OPEN_SEARCH_TAG_FILTERS_PAGE);
    }

    const policyIDsKey = !params.policyIDs ? ALL_POLICY_IDS_KEY : params.policyIDs;
    const resultsKey: `${typeof ONYXKEYS.COLLECTION.RAM_ONLY_SEARCH_TAG_FILTERS_RESULTS}${string}` = `${ONYXKEYS.COLLECTION.RAM_ONLY_SEARCH_TAG_FILTERS_RESULTS}${policyIDsKey}`;

    const optimisticData: AnyOnyxUpdate[] = shouldCancelPendingRequests
        ? [
              {
                  onyxMethod: Onyx.METHOD.SET,
                  key: resultsKey,
                  value: [],
              },
          ]
        : [];

    // The response body contains pagination metadata (hasMore, nextCursor) and tag slices needed to drive tag filter infinite scroll.
    return makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.OPEN_SEARCH_TAG_FILTERS_PAGE, {...params, canCancel: true}, {optimisticData}).then((response) => {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- OpenSearchTagFiltersPage response fields are command-specific and not declared on the shared Response type
        const tagFiltersResponse = response as OpenSearchTagFiltersPageResponse | undefined;
        const newTags = tagFiltersResponse?.tags ?? [];
        Onyx.set(resultsKey, params.cursor ? [...currentResults, ...newTags] : newTags);
        return {
            hasMore: !!tagFiltersResponse?.hasMore,
            nextCursor: tagFiltersResponse?.nextCursor ?? '',
            tags: newTags,
        };
    });
}

/**
 * Updates the pagination state for tag filter search.
 * Stored in RAM-only Onyx key so it survives component remounts but resets on app restart.
 */
function setSearchTagFiltersPagination(
    hasMore: boolean,
    nextCursor: string,
    searchQuery: string,
    policyIDs?: string,
    baseResults?: SearchTagFilterItem[],
    baseHasMore?: boolean,
    baseCursor?: string,
) {
    const policyIDsKey = !policyIDs ? ALL_POLICY_IDS_KEY : policyIDs;
    Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_SEARCH_TAG_FILTERS_PAGINATION}${policyIDsKey}`, {
        hasMore,
        nextCursor,
        searchQuery,
        policyIDs,
        baseResults,
        baseHasMore,
        baseCursor,
    });
}

function setSearchUserFiltersState(policyIDs: string, state: SearchUserFiltersState) {
    const policyIDsKey = policyIDs || ALL_POLICY_IDS_KEY;
    Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_SEARCH_USER_FILTERS_STATE}${policyIDsKey}`, state);
}

function openSearchUserFiltersPage(params: OpenSearchUserFiltersPageParams, shouldCancelPendingRequests = false): Promise<{hasMore: boolean; nextCursor: string; logins: string[]}> {
    if (shouldCancelPendingRequests) {
        HttpUtils.cancelPendingRequests(SIDE_EFFECT_REQUEST_COMMANDS.OPEN_SEARCH_USER_FILTERS_PAGE);
    }

    return makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.OPEN_SEARCH_USER_FILTERS_PAGE, {...params, canCancel: true}).then((response) => {
        // Non-sequential network errors resolve with a non-success jsonCode instead of rejecting, so reject here to avoid treating failures as an empty page.
        if (response?.jsonCode !== CONST.JSON_CODE.SUCCESS) {
            throw new Error('Failed to load search user filters');
        }

        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- OpenSearchUserFiltersPage response fields are command-specific and not declared on the shared Response type
        const userFiltersResponse = response as OpenSearchUserFiltersPageResponse;
        return {
            hasMore: !!userFiltersResponse.hasMore,
            nextCursor: userFiltersResponse.nextCursor ?? '',
            logins: getLoginsFromOnyxUpdates(response.onyxData),
        };
    });
}

function openBulkChangeApproverPage(reportIDList: OpenBulkChangeApproverPageParams['reportIDList']) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.IS_LOADING_BULK_CHANGE_APPROVER_PAGE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.IS_LOADING_BULK_CHANGE_APPROVER_PAGE,
            value: true,
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.IS_LOADING_BULK_CHANGE_APPROVER_PAGE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.IS_LOADING_BULK_CHANGE_APPROVER_PAGE,
            value: false,
        },
    ];

    write(WRITE_COMMANDS.OPEN_BULK_CHANGE_APPROVER_PAGE, {reportIDList}, {optimisticData, successData});
}

type InFlightSearchRequest = {
    shouldCalculateTotals: boolean;
    shouldSaveRecentSearch: boolean;
    /** The footer breakdown it asks the total for. Not part of the hash, so it is told apart here. */
    footerTotal?: SearchFooterTotal;
    /** Whether it asks for trip rooms. Not part of the hash either, and it changes the shape of the results. */
    shouldReturnTripRooms: boolean;
    /** The request, including any re-fire chained onto it. */
    promise?: Promise<string | number | undefined>;
    pendingShouldCalculateTotals?: boolean;
    pendingShouldSaveRecentSearch?: boolean;
    pendingUpgradeRequest?: () => Promise<string | number | undefined> | undefined;
    didSucceed?: boolean;
    hash: number;
    jsonQuery: string;
    /** False while the request waits for writes. */
    isSent: boolean;
    /** Sends a request still waiting for writes right away, for a caller that must not wait behind them */
    sendNow?: () => void;
    /** Whether the response lost its snapshot and needs a refetch after writes finish. */
    wasSnapshotDropped?: boolean;
};

// Tracks in-flight search requests by hash+offset to prevent duplicate API calls when both page-level
// and Search-internal effects fire for the same query. A request that calculates totals or declares
// save-recent-search intent is not equivalent to an in-flight request without it, so preserve one such
// request to run immediately afterward.
const inFlightSearchRequests = new Map<string, InFlightSearchRequest>();

/**
 * Invalidates sent Search snapshots before an inline edit applies its optimistic update. Requests waiting for writes
 * already include the edit when they are sent. Call synchronously before the edit's write so a Search cannot slip between them.
 * Only the edited snapshot is invalidated, so unrelated searches can still show their first results.
 */
function markInFlightSearchRequestsStale(hash: number | undefined) {
    for (const request of inFlightSearchRequests.values()) {
        if (!request.isSent || request.hash !== hash) {
            continue;
        }
        markSearchSnapshotStale(request.jsonQuery);
    }
}

/**
 * True when a running first-page request already returns what the caller wants, so the caller can skip its own request.
 * Background refreshes (auto-refetch, post-action refresh, Home) may differ in totals, footer breakdown or trip rooms.
 * A caller that needs any of those must still fire, or search() never re-fires the running request and that data never arrives.
 */
function isFirstPageSearchInFlight(queryJSON: Readonly<SearchQueryJSON>, shouldCalculateTotals: boolean, shouldReturnTripRooms: boolean) {
    const inFlightRequest = inFlightSearchRequests.get(`${queryJSON.hash}_0`);
    if (!inFlightRequest) {
        return false;
    }

    const isTripRoomsSearch = shouldReturnTripRooms && queryJSON.type === CONST.SEARCH.DATA_TYPES.TRIP;
    const isMissingTotals = shouldCalculateTotals && !inFlightRequest.shouldCalculateTotals;
    const hasDifferentFooterTotal = getFooterSelectionFromQuery(queryJSON).footerTotal !== inFlightRequest.footerTotal;
    const hasDifferentTripRooms = isTripRoomsSearch !== inFlightRequest.shouldReturnTripRooms;

    return !isMissingTotals && !hasDifferentFooterTotal && !hasDifferentTripRooms;
}

// Search mounts only after the page's request has finished, so the map above no longer holds it.
// One slot, not a set: a new query replaces the old token, so a token left behind by an abandoned query cannot skip a later refresh of it.
let pageRequestedSearch: {hash: number; shouldCalculateTotals: boolean} | undefined;

function markPageRequestedSearch(hash: number, shouldCalculateTotals: boolean) {
    pageRequestedSearch = {hash, shouldCalculateTotals};
}

/** The part of an in-flight request's dedupe key shared by every page of the query */
function getSearchDedupeKeyPrefix(hash: number) {
    return `${hash}_`;
}

/** Whether any page of this query is still waiting for its response */
function hasInFlightSearch(hash: number) {
    const keyPrefix = getSearchDedupeKeyPrefix(hash);
    for (const dedupeKey of inFlightSearchRequests.keys()) {
        if (dedupeKey.startsWith(keyPrefix)) {
            return true;
        }
    }
    return false;
}

/** Resolves once every page of this query that is waiting for its response has finished */
function waitForInFlightSearch(hash: number): Promise<void> {
    const keyPrefix = getSearchDedupeKeyPrefix(hash);
    const pendingRequests: Array<Promise<unknown>> = [];
    for (const [dedupeKey, request] of inFlightSearchRequests) {
        if (dedupeKey.startsWith(keyPrefix) && request.promise) {
            pendingRequests.push(request.promise);
        }
    }
    // search() catches its own failures, so these promises never reject
    return Promise.all(pendingRequests).then(() => undefined);
}

/** True once for the query the page just requested, and only if that request also asked for the totals wanted here. */
function consumePageRequestedSearch(hash: number, shouldCalculateTotals: boolean) {
    if (pageRequestedSearch?.hash !== hash || (shouldCalculateTotals && !pageRequestedSearch.shouldCalculateTotals)) {
        return false;
    }
    pageRequestedSearch = undefined;
    return true;
}

function clearPageRequestedSearch() {
    pageRequestedSearch = undefined;
}

let shouldPreventSearchAPI = false;
function handlePreventSearchAPI(hash: number | undefined) {
    if (typeof hash === 'undefined') {
        return {};
    }
    const {optimisticData, finallyData} = getOnyxLoadingData(hash, undefined, undefined, true);
    return {
        enableSearchAPIPrevention: () => {
            shouldPreventSearchAPI = true;
            if (optimisticData) {
                Onyx.update(optimisticData);
            }
        },
        disableSearchAPIPrevention: () => {
            shouldPreventSearchAPI = false;
            if (finallyData) {
                Onyx.update(finallyData);
            }
        },
    };
}

/**
 * Builds the backend-facing query from a client queryJSON: strips client-only fields and rewrites client-side-sorted
 * columns to a backend-supported date sort.
 */
function getBackendQueryJSON(searchQueryJSON: Readonly<SearchQueryJSON>) {
    // The Search command rejects Insights-only group-bys as invalid, so they're left out
    const queryJSON = isGroupBySupportedBySearch(searchQueryJSON.groupBy)
        ? searchQueryJSON
        : {...searchQueryJSON, groupBy: undefined, inputQuery: buildSearchQueryString({...searchQueryJSON, groupBy: undefined})};
    const {flatFilters, limit, ...queryJSONWithoutFlatFilters} = queryJSON;
    const backendQueryJSON = shouldUseBackendDateSortFallback(queryJSON.sortBy)
        ? {
              ...queryJSONWithoutFlatFilters,
              sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
              inputQuery: buildSearchQueryString({
                  ...queryJSON,
                  sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
              }),
              rawFilterList: queryJSONWithoutFlatFilters.rawFilterList?.map((filter) =>
                  filter.key === CONST.SEARCH.SYNTAX_ROOT_KEYS.SORT_BY ? {...filter, value: CONST.SEARCH.TABLE_COLUMNS.DATE} : filter,
              ),
          }
        : queryJSONWithoutFlatFilters;
    return {backendQueryJSON, limit};
}

/** The IDs of the expense reports in search data */
function getExpenseReportIDs(data: SearchResults['data']): Record<string, boolean> {
    const reportIDs: Record<string, boolean> = {};
    for (const key of Object.keys(data)) {
        if (isReportEntry(key) && isExpenseReport(data[key])) {
            reportIDs[key.replace(ONYXKEYS.COLLECTION.REPORT, '')] = true;
        }
    }
    return reportIDs;
}

function search({
    queryJSON,
    searchKey,
    offset,
    shouldCalculateTotals = false,
    isLoading,
    shouldUpdateLastSearchParams = false,
    skipWaitForWrites = false,
    shouldSaveRecentSearch = false,
    shouldShowLoading = true,
    shouldReturnTripRooms = false,
}: {
    queryJSON: Readonly<SearchQueryJSON>;
    searchKey: SearchKey | undefined;
    offset?: number;
    shouldCalculateTotals?: boolean;
    isLoading: boolean;
    shouldUpdateLastSearchParams?: boolean;
    /**
     * Tells the backend whether this query was submitted by the user, so it may be saved to the recent searches NVP.
     * Only the Search page call site should pass true. Programmatic searches (home sections, post-action
     * refreshes) must not evict the user's real recent searches. Always serialized, even when false, because the
     * backend treats a missing flag as true for backwards compatibility with older clients.
     */
    shouldSaveRecentSearch?: boolean;
    /**
     * When true, fires the search API immediately without waiting for pending writes in the sequential queue. Used by the
     * post-expense-creation flow (where the expense write is deferred) and by home screen sections that would otherwise sit behind
     * a slow OpenApp. Only pass this when the query itself doesn't depend on data OpenApp delivers — otherwise the request is sent
     * with an incomplete filter set and has to be re-fired once that data lands.
     */
    skipWaitForWrites?: boolean;
    /** When false, the request leaves `search.isLoading` unset, so the current results stay on screen without a loading state. */
    shouldShowLoading?: boolean;
    /** Makes a trip search return one row per trip room instead of travel expenses. Only sent with the TravelApproval beta. */
    shouldReturnTripRooms?: boolean;
}): Promise<string | number | undefined> | undefined {
    if (isLoading || shouldPreventSearchAPI) {
        return;
    }

    const queryError = getSearchQueryError(queryJSON, undefined, shouldReturnTripRooms);
    if (queryError) {
        const {optimisticData, finallyData} = getOnyxLoadingData(queryJSON.hash, queryJSON, offset, true, shouldCalculateTotals, shouldShowLoading);
        // Settle the snapshot as if Auth had rejected the query. The loading updates move it to its final loaded state, so
        // the error view shows and the query isn't requested again. The error goes last because optimisticData clears it.
        return Onyx.update([
            ...(optimisticData ?? []),
            ...(finallyData ?? []),
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}`,
                value: {
                    search: {responseJsonCode: CONST.JSON_CODE.INVALID_SEARCH_QUERY, errorTranslationKey: queryError},
                    errors: getMicroSecondOnyxErrorWithTranslationKey(queryError),
                },
            },
        ])
            .then(() => CONST.JSON_CODE.INVALID_SEARCH_QUERY)
            .catch((error: unknown) => {
                // Callers don't catch search(), so a failed write is logged here like the other snapshot writes
                Log.hmmm('[Search] failed to store the search query error', {error: String(error)});
                return undefined;
            });
    }

    // The backend saves a flagged search as the account's recent search and its last filters and columns. Support agents
    // search a customer's account to troubleshoot, which must not change what the customer sees when they log in.
    const shouldSaveSearchToAccount = shouldSaveRecentSearch && !isSupportAuthToken();
    const dedupeKey = `${getSearchDedupeKeyPrefix(queryJSON.hash)}${offset ?? 0}`;
    const inFlightRequest = inFlightSearchRequests.get(dedupeKey);
    const isTripRoomsSearch = shouldReturnTripRooms && queryJSON.type === CONST.SEARCH.DATA_TYPES.TRIP;
    const {footerTotal} = getFooterSelectionFromQuery(queryJSON);
    if (inFlightRequest) {
        // A caller that skips the write queue must not end up waiting behind an earlier request that does not
        if (skipWaitForWrites && !inFlightRequest.isSent) {
            inFlightRequest.sendNow?.();
        }

        // Not just EXPENSE: any type can now need totals (e.g. EXPENSE_REPORT's reportCount). Gating this
        // to one type let a totals request for another type collide with an in-flight request and get
        // silently dropped, so the total never arrived and the bulk-actions button spun forever.
        const needsTotalsUpgrade = shouldCalculateTotals && !inFlightRequest.shouldCalculateTotals;
        // A user-submitted query colliding with an unflagged in-flight request (e.g. a programmatic refresh
        // of the same query) must still reach the backend flagged, or it never enters recent searches.
        const needsSaveRecentSearchUpgrade = shouldSaveSearchToAccount && !inFlightRequest.shouldSaveRecentSearch;
        // Another footer breakdown shares the hash but not the total, so it re-fires after the in-flight one, and the
        // latest breakdown wins without racing it. Its caller gets the chain, so it waits until that total lands.
        const needsBreakdownRefire = footerTotal !== inFlightRequest.footerTotal;
        // Trip rooms and travel expenses share the hash, so a request for the other one re-fires after the in-flight one
        const needsTripRoomsRefire = isTripRoomsSearch !== inFlightRequest.shouldReturnTripRooms;
        if (needsTotalsUpgrade || needsSaveRecentSearchUpgrade || needsBreakdownRefire || needsTripRoomsRefire) {
            // Accumulate desired flags so a later upgrade for one dimension can't drop an earlier
            // upgrade for the other. Only a single pending re-fire is kept.
            inFlightRequest.pendingShouldCalculateTotals = (inFlightRequest.pendingShouldCalculateTotals ?? inFlightRequest.shouldCalculateTotals) || shouldCalculateTotals;
            inFlightRequest.pendingShouldSaveRecentSearch = (inFlightRequest.pendingShouldSaveRecentSearch ?? inFlightRequest.shouldSaveRecentSearch) || shouldSaveSearchToAccount;
            inFlightRequest.pendingUpgradeRequest = () =>
                search({
                    queryJSON,
                    searchKey,
                    offset,
                    shouldCalculateTotals: inFlightRequest.pendingShouldCalculateTotals,
                    isLoading: false,
                    shouldUpdateLastSearchParams,
                    // A replacement for a stale snapshot must include the edit, even if the joining call skipped writes.
                    skipWaitForWrites: skipWaitForWrites && !inFlightRequest.wasSnapshotDropped,
                    shouldSaveRecentSearch: inFlightRequest.pendingShouldSaveRecentSearch,
                    // A re-fire that only adds the save flag returns the same results the finished request just showed,
                    // so it must not show loading again (the footer would flash its skeleton over the totals).
                    shouldShowLoading: !inFlightRequest.didSucceed || inFlightRequest.pendingShouldCalculateTotals !== inFlightRequest.shouldCalculateTotals,
                    shouldReturnTripRooms,
                });
        }
        return needsBreakdownRefire ? inFlightRequest.promise : undefined;
    }
    // Wait for the edit without covering the optimistic rows with loading or an offline error.
    const refetchStaleSnapshot = () =>
        waitForWrites(READ_COMMANDS.SEARCH).then(() => {
            if (getIsOffline()) {
                return undefined;
            }
            return search({
                queryJSON,
                searchKey,
                offset,
                shouldCalculateTotals,
                isLoading: false,
                shouldUpdateLastSearchParams,
                shouldSaveRecentSearch,
                shouldShowLoading: false,
                skipWaitForWrites: true,
                shouldReturnTripRooms,
            });
        });

    const onyxLoadingData = getOnyxLoadingData(queryJSON.hash, queryJSON, offset, true, shouldCalculateTotals, shouldShowLoading);
    const {backendQueryJSON, limit} = getBackendQueryJSON(queryJSON);
    const query = {
        ...backendQueryJSON,
        searchKey,
        offset,
        filters: backendQueryJSON.filters ?? null,
        shouldCalculateTotals,
        shouldSaveRecentSearch: shouldSaveSearchToAccount,
        // Backend expects 'maximumResults' instead of 'limit'
        ...(limit !== undefined && {maximumResults: limit}),
        ...(isTripRoomsSearch && {shouldReturnTripRooms: true}),
    };
    const jsonQuery = serializeQueryJSONForBackend(query);
    const inFlightRequestState: InFlightSearchRequest = {
        shouldCalculateTotals,
        shouldSaveRecentSearch: shouldSaveSearchToAccount,
        footerTotal,
        shouldReturnTripRooms: isTripRoomsSearch,
        hash: queryJSON.hash,
        jsonQuery,
        isSent: false,
    };
    inFlightSearchRequests.set(dedupeKey, inFlightRequestState);
    trackSearchSnapshotAccess([queryJSON.hash]);

    if (shouldUpdateLastSearchParams) {
        saveLastSearchParams({
            queryJSON,
            offset,
            searchKey,
        });
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT | typeof ONYXKEYS.SEARCH_FILTERS>> = [...(onyxLoadingData.optimisticData ?? [])];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT | typeof ONYXKEYS.SEARCH_FILTERS>> = [...(onyxLoadingData.failureData ?? [])];
    const finallyData = onyxLoadingData.finallyData;
    // The breakdown the total now answers, so the footer can tell a total for another one apart. A later page without
    // totals keeps the earlier total, so it leaves the stamp alone.
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>> =
        shouldCalculateTotals || !offset
            ? [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}`, value: {search: {footerTotal: footerTotal ?? CONST.SEARCH.FOOTER_TOTAL.TOTAL}}}]
            : [];

    if (searchKey) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.SEARCH_FILTERS,
            value: {
                [searchKey]: {
                    query: query.inputQuery,
                },
            },
        });
    }

    const startRequest = () => {
        inFlightRequestState.isSent = true;
        return makeRequestWithSideEffects(READ_COMMANDS.SEARCH, {hash: queryJSON.hash, jsonQuery}, {optimisticData, successData, finallyData, failureData})
            .then((result) => {
                const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}` as const;
                // To-do responses list the other collections first and the snapshot last.
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Search response onyxData values are command-specific and not typed per key on the shared Response type
                const response = result?.onyxData?.find((update) => update.key === snapshotKey)?.value as OnyxSearchResponse | undefined;
                inFlightRequestState.didSucceed = result?.jsonCode === CONST.JSON_CODE.SUCCESS;

                // Preserve an existing totals/recent-search upgrade rather than scheduling a duplicate refetch.
                if (releaseSearchSnapshot(jsonQuery)) {
                    inFlightRequestState.wasSnapshotDropped = true;
                    inFlightRequestState.pendingUpgradeRequest ??= refetchStaleSnapshot;
                    return result?.jsonCode;
                }

                // The UI treats a successful response with no snapshot data as an empty result, so record it for diagnosis.
                if (result?.jsonCode === CONST.JSON_CODE.SUCCESS && response?.data === undefined) {
                    Log.info('[Search] loading_terminal_empty', false, {hash: queryJSON.hash, type: queryJSON.type});
                }

                // Store the failing code alongside the errors it produced. The snapshot is the only place this
                // survives a reload, and the error view needs it to tell an invalid query apart from a retryable one.
                if (result !== undefined && result.jsonCode !== CONST.JSON_CODE.SUCCESS) {
                    const responseJsonCode = typeof result.jsonCode === 'number' ? result.jsonCode : CONST.JSON_CODE.NO_RESPONSE;
                    const errorTranslationKey = responseJsonCode === CONST.JSON_CODE.INVALID_SEARCH_QUERY ? getSearchErrorMessage(result) : undefined;
                    Onyx.merge(snapshotKey, {
                        search: {responseJsonCode, errorTranslationKey},
                        ...(errorTranslationKey && {errors: getMicroSecondOnyxErrorWithTranslationKey(errorTranslationKey)}),
                    }).catch((error: unknown) => Log.hmmm('[Search] failed to store the search response code', {error: String(error)}));
                }

                // Record the reports this to-do response held. Totals bring a fresh count, so they restart the record.
                if (searchKey && EXPENSE_REPORT_TODO_SEARCH_KEYS.has(searchKey) && result?.jsonCode === CONST.JSON_CODE.SUCCESS) {
                    const countedReportIDs = getExpenseReportIDs(response?.data ?? {});
                    const clearRecord = shouldCalculateTotals ? Onyx.merge(snapshotKey, {search: {countedReportIDs: null}}) : Promise.resolve();
                    clearRecord
                        .then(() => Onyx.merge(snapshotKey, {search: {countedReportIDs}}))
                        .catch((error: unknown) => Log.hmmm('[Search] failed to record the counted reports', {error: String(error)}));
                }

                if (shouldUpdateLastSearchParams) {
                    saveLastSearchParams({
                        queryJSON,
                        offset,
                        hasMoreResults: !!response?.search?.hasMoreResults,
                        searchKey,
                    });
                }

                return result?.jsonCode;
            })
            .catch(async (error) => {
                // A network-level rejection (no HTTP response at all, e.g. offline/timeout) never reaches
                // SaveResponseInOnyx, so nothing else applies failureData/finallyData for it. Apply both here so
                // the snapshot records the error and still reaches the terminal `loaded` state. NO_RESPONSE stands for
                // "failed with no usable response code", which is exactly this case.
                await Onyx.update([
                    ...(failureData ?? []),
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}`,
                        value: {search: {responseJsonCode: CONST.JSON_CODE.NO_RESPONSE}},
                    },
                ]);
                await Onyx.update(finallyData ?? []);
                throw error;
            })
            .finally(() => {
                // Both outcomes rewrite the snapshot, so it needs an access record even if it was evicted mid-flight
                trackSearchSnapshotAccess([queryJSON.hash]);
                releaseSearchSnapshot(jsonQuery);
                inFlightSearchRequests.delete(dedupeKey);
                return inFlightRequestState.pendingUpgradeRequest?.();
            });
    };

    // Catch here so every caller (the page-load fire in useSearchPageSetup and the re-search handlers
    // in SearchPage/SearchPageNarrow) is covered without a separate catch each. Failure and terminal state
    // are already applied, so this only prevents the rejection from floating into the browser's
    // onunhandledrejection (APP-5J) while still logging it for diagnosis. Resolves to undefined so
    // callers' .then still runs and reads a real (falsy) jsonCode.
    const handleSearchError = (error: unknown) => {
        Log.hmmm('[Search] search() request failed', {error: String(error)});
        return undefined;
    };

    if (skipWaitForWrites) {
        inFlightRequestState.promise = startRequest().catch(handleSearchError);
        return inFlightRequestState.promise;
    }

    // A search can sit behind the whole write queue here. That wait happens before the request is dispatched, so none of the
    // SearchData spans around the fetch can see it. The dedupe above guarantees one in-flight search per key, so the key is a safe span id.
    const queueSpanId = `${CONST.TELEMETRY.SPAN_SEARCH_DATA.QUEUE}_${dedupeKey}`;
    startSpan(queueSpanId, {
        name: CONST.TELEMETRY.SPAN_SEARCH_DATA.QUEUE,
        op: CONST.TELEMETRY.SPAN_SEARCH_DATA.QUEUE,
        forceTransaction: true,
        attributes: {
            [CONST.TELEMETRY.ATTRIBUTE_COMMAND]: READ_COMMANDS.SEARCH,
            [CONST.TELEMETRY.ATTRIBUTE_SEARCH_TYPE]: queryJSON.type,
            [CONST.TELEMETRY.ATTRIBUTE_SEARCH_VIEW]: queryJSON.view,
        },
    });

    let sentRequest: ReturnType<typeof startRequest> | undefined;
    const startRequestOnce = () => {
        if (!sentRequest) {
            endSpan(queueSpanId);
            sentRequest = startRequest();
        }
        return sentRequest;
    };

    // The chain below still settles after the writes and logs a failure, so an early send only keeps the rejection from floating
    inFlightRequestState.sendNow = () => {
        startRequestOnce().catch(() => undefined);
    };
    inFlightRequestState.promise = waitForWrites(READ_COMMANDS.SEARCH)
        .then(startRequestOnce)
        .catch((error: unknown) => {
            // No-op once the wait resolved and the span already ended. This only covers a rejection before that.
            cancelSpan(queueSpanId);
            return handleSearchError(error);
        });
    return inFlightRequestState.promise;
}

/**
 * Fetches converted footer-total figures for the Search footer currency picker. The Auth command merges the
 * results into the SEARCH_FOOTER_CONVERSION cache via onyxData (nested under the target currency), leaving the
 * live search snapshot untouched:
 *  - transactionIDList: each transaction's converted amount.
 *  - reportIDList: each report's converted total (the Reports search).
 *  - neither: the whole-search converted total/count + the first page's per-transaction amounts.
 * Callers should check the cache first to avoid redundant requests.
 */
function getFooterConvertedAmounts({
    queryJSON,
    searchKey,
    targetCurrency,
    transactionIDList,
    reportIDList,
    sources,
    shouldTrackQueryTotal = false,
}: {
    queryJSON: Readonly<SearchQueryJSON>;
    searchKey: SearchKey | undefined;
    targetCurrency: string;
    transactionIDList?: string;
    reportIDList?: string;
    /** Default-currency source figures to stamp the requested conversions against (for stale detection on edit). */
    sources?: SearchFooterConversion['sources'];
    /**
     * Whether the request asks for the query's own total, read under the query's hash. That total is cleared while the request is in flight, so an
     * earlier answer never stands in for this one, and a failure is recorded under the hash, where only asking that query again clears it.
     */
    shouldTrackQueryTotal?: boolean;
}) {
    if (!targetCurrency) {
        return;
    }

    // searchKey changes what the backend query matches (e.g. unapprovedCash excludes card expenses), so it must be
    // sent exactly as search() sends it or the converted totals cover a different expense set than the snapshot.
    const {backendQueryJSON} = getBackendQueryJSON(queryJSON);
    const jsonQuery = serializeQueryJSONForBackend({
        ...backendQueryJSON,
        searchKey,
        filters: backendQueryJSON.filters ?? null,
    });

    const queryTotalByCurrency = {[queryJSON.hash]: {[targetCurrency]: null}};
    // Each transaction's, report's and group's own failure, which only asking for that item again clears. The items are the ones the request stamps,
    // which a group request, sending no IDs, can only name that way.
    const getFailuresByID = (ids: string[], hasFailed: true | null) => Object.fromEntries(ids.map((id) => [id, {[targetCurrency]: hasFailed}]));
    const transactionIDs = Object.keys(sources?.transactions ?? {});
    const reportIDs = Object.keys(sources?.reports ?? {});
    const groupKeys = Object.keys(sources?.groups ?? {});
    const getItemFailures = (hasFailed: true | null) => ({
        ...(transactionIDs.length > 0 && {failedTransactions: getFailuresByID(transactionIDs, hasFailed)}),
        ...(reportIDs.length > 0 && {failedReports: getFailuresByID(reportIDs, hasFailed)}),
        ...(groupKeys.length > 0 && {failedGroups: getFailuresByID(groupKeys, hasFailed)}),
    });

    read(
        READ_COMMANDS.GET_TRANSACTIONS_CONVERTED_AMOUNT,
        {
            jsonQuery,
            targetCurrency,
            ...(transactionIDList && {transactionIDList}),
            ...(reportIDList && {reportIDList}),
        },
        {
            // Stamp the source figures this request converts (and clear any prior failure of what it converts) so a later
            // edit that moves them is detected as stale and the footer can retry. The command merges its converted
            // figures into the same key, so the stamp and the converted value live side by side.
            optimisticData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.SEARCH_FOOTER_CONVERSION,
                    value: {
                        ...(sources && {sources}),
                        ...(shouldTrackQueryTotal && {searchTotals: queryTotalByCurrency, failedSearchTotals: queryTotalByCurrency}),
                        ...getItemFailures(null),
                    },
                },
            ],
            // A failed read leaves no converted value, so record the failure; the footer then falls back to the default
            // total instead of the stale converted value (or a skeleton that would stay until the next edit/reconnect).
            failureData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.SEARCH_FOOTER_CONVERSION,
                    value: {
                        ...(shouldTrackQueryTotal && {failedSearchTotals: {[queryJSON.hash]: {[targetCurrency]: true}}}),
                        ...getItemFailures(true),
                    },
                },
            ],
        },
    );
}

/**
 * Clears the footer-currency conversion cache. The converted figures are ephemeral, session-scoped display
 * data, so they are dropped when leaving Search rather than persisted across sessions.
 */
function clearFooterConversion() {
    Onyx.set(ONYXKEYS.SEARCH_FOOTER_CONVERSION, null);
}

type SubmitMoneyRequestOnSearchParams = {
    hash: number;
    reportList: Report[];
    policy: Policy[];
    submitterLogin: string | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    rules: OnyxCollection<Rule>;
    personalDetailsByLogins: PersonalDetailsByLogin;
    delegateAccountID: number | undefined;
    currentSearchKey?: SearchKey;
    managerEmail?: string;
    managerAccountID?: number;
    currentUserAccountID?: number;
    shouldResolveAcknowledgedViolations?: boolean;
};

function submitMoneyRequestOnSearch({
    hash,
    reportList,
    policy,
    submitterLogin,
    getCurrencyDecimals,
    rules,
    personalDetailsByLogins,
    currentSearchKey,
    managerEmail,
    managerAccountID,
    currentUserAccountID,
    delegateAccountID,
    shouldResolveAcknowledgedViolations,
}: SubmitMoneyRequestOnSearchParams) {
    const firstReport = reportList.at(0);
    if (!firstReport) {
        return;
    }
    const firstPolicy = policy.at(0);
    const isDEWPolicy = hasDynamicExternalWorkflow(firstPolicy);
    const isSubmitAndClosePolicy = isSubmitAndClose(firstPolicy);
    // DEW policies resolve the workflow on the backend, so skip the optimistic status and only add the action offline
    const shouldAddOptimisticSubmitAction = !isDEWPolicy || getIsOffline();
    const adminAccountID = firstPolicy?.role === CONST.POLICY.ROLE.ADMIN ? currentUserAccountID : undefined;
    const optimisticSubmittedReportAction = buildOptimisticSubmittedReportAction(
        firstReport.total ?? 0,
        firstReport.currency ?? '',
        firstReport.reportID,
        adminAccountID,
        firstPolicy?.approvalMode,
        delegateAccountID,
        getCurrencyDecimals,
    );
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
            key: ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE,
            value: Object.fromEntries(reportList.map((report) => [`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${report?.reportID}`, {isActionLoading: true}])),
        },
    ];

    if (shouldAddOptimisticSubmitAction) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${firstReport.reportID}`,
            value: {[optimisticSubmittedReportAction.reportActionID]: optimisticSubmittedReportAction as ReportAction},
        });
    }
    if (!isDEWPolicy) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${firstReport.reportID}`,
            value: isSubmitAndClosePolicy
                ? {stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.CLOSED}
                : {stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED},
        });
    }
    // Clear errors from a previous failed submit
    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
        key: ONYXKEYS.COLLECTION.REPORT,
        value: Object.fromEntries(reportList.map((report) => [`${ONYXKEYS.COLLECTION.REPORT}${report?.reportID}`, {errors: null}])),
    });

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE | typeof ONYXKEYS.COLLECTION.SNAPSHOT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
            key: ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE,
            value: Object.fromEntries(reportList.map((report) => [`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${report?.reportID}`, {isActionLoading: false}])),
        },
    ];

    if (shouldAddOptimisticSubmitAction) {
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${firstReport.reportID}`,
            value: {[optimisticSubmittedReportAction.reportActionID]: {pendingAction: null}},
        });
    }

    // If we are on the 'Submit' suggested search, remove the report from the view once the action is taken, don't wait for the view to be re-fetched via Search
    if (currentSearchKey === CONST.SEARCH.SEARCH_KEYS.SUBMIT) {
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`,
            value: {
                data: Object.fromEntries(reportList.map((report) => [`${ONYXKEYS.COLLECTION.REPORT}${report?.reportID}`, null])),
            },
        });
    }

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
            key: ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE,
            value: Object.fromEntries(reportList.map((report) => [`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${report?.reportID}`, {isActionLoading: false}])),
        },
        {
            onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
            key: ONYXKEYS.COLLECTION.REPORT,
            value: Object.fromEntries(
                reportList.map((report) => [
                    `${ONYXKEYS.COLLECTION.REPORT}${report?.reportID}`,
                    {
                        errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                    },
                ]),
            ),
        },
    ];

    if (shouldAddOptimisticSubmitAction) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${firstReport.reportID}`,
            value: {[optimisticSubmittedReportAction.reportActionID]: null},
        });
    }
    if (!isDEWPolicy) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${firstReport.reportID}`,
            value: {stateNum: firstReport.stateNum ?? CONST.REPORT.STATE_NUM.OPEN, statusNum: firstReport.statusNum ?? CONST.REPORT.STATUS_NUM.OPEN},
        });
    }

    const trimmedManagerEmail = managerEmail?.trim();
    const managerAccountIDFromEmail = trimmedManagerEmail ? getAccountIDForSubmitManagerEmail(trimmedManagerEmail, firstPolicy?.employeeList, personalDetailsByLogins) : undefined;
    const submitReportManagerAccountID = getSubmitReportManagerAccountID(firstPolicy, firstReport, submitterLogin, rules, personalDetailsByLogins);

    // When an explicit manager email can't be resolved to an accountID, send the email alone rather than a mismatched
    // accountID from the approval chain, which would point the server at someone other than the chosen approver.
    const resolvedManagerAccountID = trimmedManagerEmail ? (managerAccountID ?? managerAccountIDFromEmail) : submitReportManagerAccountID;

    const parameters: SubmitReportParams = {
        reportID: firstReport.reportID,
        reportActionID: optimisticSubmittedReportAction.reportActionID,
        ...(resolvedManagerAccountID !== undefined ? {managerAccountID: resolvedManagerAccountID} : {}),
        ...(trimmedManagerEmail ? {managerEmail: trimmedManagerEmail} : {}),
        ...(shouldResolveAcknowledgedViolations ? {shouldResolveAcknowledgedViolations} : {}),
    };

    // The SubmitReport command is not 1:1:1 yet, which means creating a separate SubmitMoneyRequestOnSearch command is not feasible until https://github.com/Expensify/Expensify/issues/451223 is done.
    // In the meantime, we'll call SubmitReport which works for a single expense only, so not bulk actions are possible.
    write(WRITE_COMMANDS.SUBMIT_REPORT, parameters, {
        optimisticData,
        successData,
        failureData,
    });
}

function exportToIntegrationOnSearch(hash: number, reportIDs: string[], connectionName: ConnectionName, policy: OnyxEntry<Policy>, currentSearchKey?: SearchKey) {
    if (!reportIDs.length) {
        return;
    }
    const optimisticReportActions: Record<string, string> = {};

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
            key: ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE,
            value: Object.fromEntries(reportIDs.map((reportID) => [`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`, {isActionLoading: true}])),
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [];

    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
            key: ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE,
            value: Object.fromEntries(reportIDs.map((reportID) => [`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`, {isActionLoading: false}])),
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [];

    for (const reportID of reportIDs) {
        const optimisticAction = buildOptimisticExportIntegrationAction(connectionName, false, getExportLabelForConnection(connectionName, policy));
        const successAction: OptimisticExportIntegrationAction = {
            ...optimisticAction,
            pendingAction: null,
        };
        const optimisticReportActionID = optimisticAction.reportActionID;

        optimisticReportActions[reportID] = optimisticReportActionID;

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [optimisticReportActionID]: optimisticAction,
            },
        });

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                pendingFields: {
                    export: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
            },
        });

        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [optimisticReportActionID]: successAction,
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [optimisticReportActionID]: null,
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                pendingFields: {
                    export: null,
                },
            },
        });
    }

    // If we are on the 'Export' suggested search, remove the report from the view once the action is taken, don't wait for the view to be re-fetched via Search
    if (currentSearchKey === CONST.SEARCH.SEARCH_KEYS.EXPORT) {
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`,
            value: {
                data: Object.fromEntries(reportIDs.map((reportID) => [`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, null])),
            },
        });
    }

    const params = {
        reportIDList: reportIDs,
        connectionName,
        type: 'MANUAL',
        optimisticReportActions: JSON.stringify(optimisticReportActions),
    } satisfies ReportExportParams;

    write(WRITE_COMMANDS.REPORT_EXPORT, params, {
        optimisticData,
        successData,
        failureData,
        finallyData,
    });
}

// Refactoring this to a params object would touch every call site and is out of scope here.
// eslint-disable-next-line @typescript-eslint/max-params
function rejectMoneyRequestInBulk(
    reportID: string,
    comment: string,
    policy: OnyxEntry<Policy>,
    transactionIDs: string[],
    currentUserAccountIDParam: number,
    currentUserLogin: string,
    isASAPSubmitBetaEnabled: boolean,
    delegateAccountID: number | undefined,
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'],
    rules: OnyxCollection<Rule>,
    personalDetailsByLogins: PersonalDetailsByLogin,
    reportTransactionsCollection: Record<string, Transaction>,
    isChatReportArchived: boolean,
    allReports: OnyxCollection<Report>,
    allTransactions: OnyxCollection<Transaction>,
    hash?: number,
) {
    const optimisticData: Array<RejectMoneyRequestData['optimisticData'][number] | OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [];
    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [];
    const successData: RejectMoneyRequestData['successData'] = [];
    const failureData: RejectMoneyRequestData['failureData'] = [];

    const loadingData = hash !== undefined ? getOnyxLoadingData(hash) : {optimisticData: undefined, finallyData: undefined};
    optimisticData.push(...(loadingData.optimisticData ?? []));
    finallyData.push(...(loadingData.finallyData ?? []));

    const transactionIDToRejectReportAction: Record<
        string,
        {
            rejectedActionReportActionID: string;
            rejectedCommentReportActionID: string;
        }
    > = {};
    for (const transactionID of transactionIDs) {
        const data = prepareRejectMoneyRequestData({
            transactionID,
            transaction: allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`],
            reportID,
            comment,
            policy,
            currentUserAccountIDParam,
            currentUserLogin,
            isASAPSubmitBetaEnabled,
            delegateAccountID,
            getCurrencyDecimals,
            rules,
            personalDetailsByLogins,
            shouldUseBulkAction: true,
            reportTransactionsCollection,
            isChatReportArchived,
            allReports,
        });
        if (data) {
            optimisticData.push(...data.optimisticData);
            successData.push(...data.successData);
            failureData.push(...data.failureData);
            transactionIDToRejectReportAction[transactionID] = {
                rejectedActionReportActionID: data.parameters.rejectedActionReportActionID,
                rejectedCommentReportActionID: data.parameters.rejectedCommentReportActionID,
            };
        }
    }

    write(
        WRITE_COMMANDS.REJECT_MONEY_REQUEST_IN_BULK,
        {
            reportID,
            comment: getParsedComment(comment),
            transactionIDToRejectReportAction: JSON.stringify(transactionIDToRejectReportAction),
        },
        {optimisticData, successData, failureData, finallyData},
    );
}

/** Minimal transaction info needed for reject - only reportID is used */
type TransactionReportInfo = {
    reportID?: string;
};

function rejectMoneyRequestsOnSearch({
    hash,
    selectedTransactions,
    comment,
    allPolicies,
    allReports,
    allReportNameValuePairs,
    currentUserAccountIDParam,
    currentUserLogin,
    isASAPSubmitBetaEnabled,
    delegateAccountID,
    getCurrencyDecimals,
    allReportsTransactionsAndViolations,
    allTransactions,
    rules,
    personalDetailsByLogins,
}: {
    hash: number;
    selectedTransactions: Record<string, TransactionReportInfo>;
    comment: string;
    allPolicies: OnyxCollection<Policy>;
    allReports: OnyxCollection<Report>;
    allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
    currentUserAccountIDParam: number;
    currentUserLogin: string;
    isASAPSubmitBetaEnabled: boolean;
    delegateAccountID: number | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    allReportsTransactionsAndViolations: ReportTransactionsAndViolationsByReportID | undefined;

    /** Read by ID because the report index files an expense whose reject failed under its old report, even after it moves */
    allTransactions: OnyxCollection<Transaction>;
    rules: OnyxCollection<Rule>;
    personalDetailsByLogins: PersonalDetailsByLogin;
}) {
    const transactionIDs = Object.keys(selectedTransactions);

    const transactionsByReport = transactionIDs.reduce<Record<string, string[]>>((acc, transactionID) => {
        const reportID = selectedTransactions[transactionID].reportID;

        if (!reportID) {
            return acc;
        }

        if (!acc[reportID]) {
            acc[reportID] = [];
        }

        acc[reportID].push(transactionID);

        return acc;
    }, {});

    const isSingleReport = Object.keys(transactionsByReport).length === 1;
    let urlToNavigateBack;
    for (const [reportID, selectedTransactionIDs] of Object.entries(transactionsByReport)) {
        const report = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
        if (!report) {
            Log.info('[BulkReject] Report is missing from live Onyx', false, {reportID});
        }
        const totalReportTransactions = report?.transactionCount ?? 0;
        const reportTransactionsCollection = allReportsTransactionsAndViolations?.[reportID]?.transactions ?? {};

        // Subtract pending deletes to get accurate count when transactions are deleted offline
        const pendingDeleteCount = Object.values(reportTransactionsCollection).filter((transaction) => transaction.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE).length;
        const effectiveTransactionCount = totalReportTransactions - pendingDeleteCount;
        const areAllExpensesSelected = selectedTransactionIDs.length === effectiveTransactionCount;
        const policy = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`];
        const isPolicyDelayedSubmissionEnabled = policy ? isDelayedSubmissionEnabled(policy) : false;
        const isChatReportArchived = isArchivedReport(allReportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report?.chatReportID}`]);
        if (isPolicyDelayedSubmissionEnabled && areAllExpensesSelected) {
            rejectMoneyRequestInBulk(
                reportID,
                comment,
                policy,
                selectedTransactionIDs,
                currentUserAccountIDParam,
                currentUserLogin,
                isASAPSubmitBetaEnabled,
                delegateAccountID,
                getCurrencyDecimals,
                rules,
                personalDetailsByLogins,
                reportTransactionsCollection,
                isChatReportArchived,
                allReports,
                allTransactions,
                hash,
            );
        } else {
            // Share a single destination ID across all rejections from the same source report
            const sharedRejectedToReportID = generateReportID();
            let existingRejectedReport: OnyxEntry<Report>;
            const setExistingRejectedReport = (nextRejectedReport: OnyxEntry<Report>) => {
                existingRejectedReport = nextRejectedReport;
            };
            for (const transactionID of selectedTransactionIDs) {
                rejectMoneyRequest({
                    transactionID,
                    transaction: allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`],
                    reportID,
                    comment,
                    policy,
                    currentUserAccountIDParam,
                    currentUserLogin,
                    isASAPSubmitBetaEnabled,
                    delegateAccountID,
                    getCurrencyDecimals,
                    rules,
                    personalDetailsByLogins,
                    options: {
                        sharedRejectedToReportID,
                        existingRejectedReport,
                        setExistingRejectedReport,
                    },
                    reportTransactionsCollection,
                    isChatReportArchived,
                    allReports,
                });
            }
        }
        if (isSingleReport && areAllExpensesSelected && !isPolicyDelayedSubmissionEnabled) {
            const searchFullScreenRoutes = navigationRef.getRootState()?.routes.findLast((route) => route.name === NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR);
            const lastRoute = searchFullScreenRoutes?.state?.routes?.at(-1);
            const focusedNavigator = navigationRef.getRootState()?.routes?.at(-1);
            const isUserOnSearchPage = isSearchTopmostFullScreenRoute() && lastRoute?.name === SCREENS.SEARCH.ROOT;
            const isUserOnSearchMoneyRequestReport =
                focusedNavigator?.name === NAVIGATORS.RIGHT_MODAL_NAVIGATOR &&
                focusedNavigator?.state?.routes?.some((route) => route.name === SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT);
            if (isUserOnSearchPage) {
                const searchParams = lastRoute?.params;
                if (isUserOnSearchMoneyRequestReport && isSearchRootParams(searchParams)) {
                    urlToNavigateBack = ROUTES.SEARCH_ROOT.getRoute({
                        query: searchParams.q,
                        ...(searchParams?.rawQuery && {rawQuery: searchParams.rawQuery}),
                        ...(searchParams?.name && {name: searchParams.name}),
                        ...(searchParams?.searchKey && {searchKey: searchParams.searchKey}),
                    });
                } else {
                    urlToNavigateBack = undefined;
                }
            } else {
                urlToNavigateBack = ROUTES.REPORT_WITH_ID.getRoute(report?.chatReportID);
            }
        }
    }
    return urlToNavigateBack;
}

type RejectExpenseReportsOnSearchParams = {
    hash: number;

    /** Rejected reports leave the snapshot only on the Approve to-do, since they no longer wait on the current user there */
    currentSearchKey: SearchKey | undefined;

    reportIDs: string[];

    /** The one reason the user entered, posted on every rejected report */
    comment: string;

    /** The search results, which hold the reports the user selected but hasn't opened */
    searchData: SearchResultDataType | undefined;

    allReports: OnyxCollection<Report>;
    currentUserAccountID: number;
    currentUserDisplayName: string | undefined;
    currentUserAvatarSource: AvatarSource | undefined;
    isTrackIntentUser: boolean | undefined;
    delegateAccountID: number | undefined;
    rules: OnyxCollection<Rule>;
};

/**
 * Rejects each selected report back to its submitter, with one RejectExpenseReport call per report. Each call carries its own
 * failure data, so a report the server can't reject rolls back and shows its error while the other reports stay rejected.
 */
function rejectExpenseReportsOnSearch({
    hash,
    currentSearchKey,
    reportIDs,
    comment,
    searchData,
    allReports,
    currentUserAccountID,
    currentUserDisplayName,
    currentUserAvatarSource,
    isTrackIntentUser,
    delegateAccountID,
    rules,
}: RejectExpenseReportsOnSearchParams) {
    for (const reportID of reportIDs) {
        const liveReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
        const snapshotReport = searchData?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
        // The live report wins because a failed reject restores the fields read from it, like the next step, which the snapshot may not have.
        // It is layered over the snapshot because rejecting a report the user never opened leaves a partial live report without the submitter.
        const report = liveReport && snapshotReport ? {...snapshotReport, ...liveReport} : (liveReport ?? snapshotReport);
        if (!report?.ownerAccountID) {
            Log.info('[BulkRejectReports] Skipping report: report or its submitter not found in Onyx or the search snapshot', false, {reportID});
            continue;
        }

        rejectExpenseReport(
            report,
            report.ownerAccountID,
            comment,
            currentUserAccountID,
            currentUserDisplayName,
            currentUserAvatarSource,
            isTrackIntentUser,
            delegateAccountID,
            rules,
            getSearchActionOnyxData(hash, reportID, currentSearchKey, [CONST.SEARCH.SEARCH_KEYS.APPROVE]),
        );
    }
}

function exportSearchItemsToCSV(
    {
        jsonQuery,
        reportIDList,
        transactionIDList,
        excludedTransactionIDList,
        isBasicExport,
        exportColumnLabels,
        exportName,
        isGroupExport,
        isGroupsOnly,
        searchViolationNameList,
        exportMode,
        entryIDs,
        feedCountry,
        policyID,
    }: ExportSearchItemsToCSVParams,
    onDownloadFailed: () => void,
    translate: LocalizedTranslate,
    allReportsTransactionsAndViolations: ReportTransactionsAndViolationsByReportID | undefined,
) {
    const reportIDSet = new Set<string>();
    const transactionIDSet = new Set(transactionIDList);
    for (const reportID of reportIDList) {
        const allReportTransactions = Object.values(allReportsTransactionsAndViolations?.[reportID]?.transactions ?? {});

        // We'll include the report if all of its transactions are included in the transactionIDList
        let areAllTransactionsIncludedInList = true;
        for (const transaction of allReportTransactions) {
            // Ignore transactions that are pending deletion
            if (transaction.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
                continue;
            }

            // If any transaction is not included in the transactionIDList, we'll exclude the report
            if (!transactionIDSet.has(transaction.transactionID)) {
                areAllTransactionsIncludedInList = false;
                break;
            }
        }

        if (areAllTransactionsIncludedInList) {
            reportIDSet.add(reportID);
        }
    }

    const finalParameters = enhanceParameters(WRITE_COMMANDS.EXPORT_SEARCH_ITEMS_TO_CSV, {
        jsonQuery,
        reportIDList: Array.from(reportIDSet),
        transactionIDList,
        ...(excludedTransactionIDList?.length ? {excludedTransactionIDList} : {}),
        isBasicExport,
        exportColumnLabels,
        isGroupExport,
        isGroupsOnly,
        ...(searchViolationNameList?.length ? {searchViolationNameList} : {}),
        // In settlement mode the backend uses these explicit IDs and scope, so forward them instead of the query scope.
        ...(exportMode === CONST.EXPORT_MODE.EXPENSIFY_CARD_SETTLEMENTS
            ? {exportMode, entryIDs: entryIDs ?? [], ...(feedCountry ? {feedCountry} : {}), ...(policyID ? {policyID} : {})}
            : {}),
    });

    const formData = buildDownloadFormData(getCommandURL({command: WRITE_COMMANDS.EXPORT_SEARCH_ITEMS_TO_CSV}), finalParameters);

    return fileDownload(
        translate,
        getCommandURL({command: WRITE_COMMANDS.EXPORT_SEARCH_ITEMS_TO_CSV}),
        getExportFileName(exportName, rand64()),
        '',
        false,
        formData,
        CONST.NETWORK.METHOD.POST,
        onDownloadFailed,
        undefined,
        false,
    );
}

function queueExportSearchItemsToCSV({
    jsonQuery,
    reportIDList,
    transactionIDList,
    excludedTransactionIDList,
    isBasicExport,
    exportColumnLabels,
    exportName,
    isGroupsOnly,
}: ExportSearchItemsToCSVParams): string {
    const exportID = rand64();
    const onyxKey = `${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${exportID}` as const;

    const optimisticData: AnyOnyxUpdate[] = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: onyxKey,
            value: {
                state: CONST.EXPORT_DOWNLOAD.STATE.PREPARING,
                exportType: CONST.EXPORT_DOWNLOAD.TYPE.CSV,
            },
        },
    ];

    const failureData: AnyOnyxUpdate[] = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: onyxKey,
            value: {
                state: CONST.EXPORT_DOWNLOAD.STATE.FAILED,
                exportType: CONST.EXPORT_DOWNLOAD.TYPE.CSV,
            },
        },
    ];
    // No enhanceParameters here: a saved authToken would be resent unchanged after every reauthentication.
    const parameters: QueueExportSearchItemsToCSVParams = {
        jsonQuery,
        reportIDList,
        transactionIDList,
        ...(excludedTransactionIDList?.length ? {excludedTransactionIDList} : {}),
        isBasicExport,
        exportColumnLabels,
        exportName,
        exportID,
        isGroupsOnly,
    };

    markExportInitiatedLocally(exportID);

    write(WRITE_COMMANDS.QUEUE_EXPORT_SEARCH_ITEMS_TO_CSV, parameters, {
        optimisticData,
        failureData,
    });

    return exportID;
}

function queueExportSearchWithTemplate(
    {templateName, templateType, jsonQuery, reportIDList, transactionIDList, policyID, exportName}: ExportSearchWithTemplateParams,
    shouldTrackExportProgress = false,
): string {
    const exportID = rand64();
    const onyxKey = `${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${exportID}` as const;

    const onyxData: OnyxData<typeof onyxKey> = shouldTrackExportProgress
        ? {
              optimisticData: [
                  {
                      onyxMethod: Onyx.METHOD.SET,
                      key: onyxKey,
                      value: {
                          state: CONST.EXPORT_DOWNLOAD.STATE.PREPARING,
                          exportType: CONST.EXPORT_DOWNLOAD.TYPE.CSV,
                      },
                  },
              ],
              failureData: [
                  {
                      onyxMethod: Onyx.METHOD.SET,
                      key: onyxKey,
                      value: {
                          state: CONST.EXPORT_DOWNLOAD.STATE.FAILED,
                          exportType: CONST.EXPORT_DOWNLOAD.TYPE.CSV,
                      },
                  },
              ],
          }
        : {};

    // No enhanceParameters here, same reason as queueExportSearchItemsToCSV.
    const parameters: QueueExportSearchWithTemplateParams = {
        templateName,
        templateType,
        jsonQuery,
        reportIDList,
        transactionIDList,
        policyID,
        exportName,
        ...(shouldTrackExportProgress ? {exportID} : {}),
    };

    if (shouldTrackExportProgress) {
        markExportInitiatedLocally(exportID);
    }

    write(WRITE_COMMANDS.QUEUE_EXPORT_SEARCH_WITH_TEMPLATE, parameters, onyxData);

    return exportID;
}

/**
 * Queues a manual bulk payment for every report matching the given search query. The backend pages through all matches itself,
 * so this covers reports beyond the currently loaded page(s) when "Select all" is checked in Search.
 * With a bank payment it pays through the bank account and skips the reports it can't pay that way, saving each under the reason, otherwise it marks every report as paid.
 */
function queueBulkPayReports(jsonQuery: string, bankPayment?: {paymentType: PaymentMethodType; bankAccountID?: number}) {
    const {bulkActionID, onyxData} = buildBulkActionOnyxData(CONST.SEARCH.BULK_ACTION_TYPES.PAY, bankPayment?.paymentType);
    write(WRITE_COMMANDS.QUEUE_BULK_PAY_REPORTS, {jsonQuery, bulkActionID, ...bankPayment}, onyxData);
}

type BulkExpenseActionType = typeof CONST.SEARCH.BULK_ACTION_TYPES.HOLD | typeof CONST.SEARCH.BULK_ACTION_TYPES.UNHOLD | typeof CONST.SEARCH.BULK_ACTION_TYPES.REJECT;

/**
 * Queues a Hold, Unhold or Reject, with the reason for Hold and Reject, for every expense matching a Select all search that the user can act on.
 * The expenses checked again inside a deselected group are sent too, since the search leaves out their whole group.
 */
function queueBulkExpenseAction(
    action: BulkExpenseActionType,
    allMatchingQuery: {jsonQuery: string; excludedTransactionIDList: string[]} | undefined,
    rowsCheckedInExcludedGroups: SelectedTransactions,
    comment = '',
) {
    if (!allMatchingQuery) {
        Log.info(`[BulkExpenseAction] Dropping bulk ${action}: an excluded row could not be resolved`);
        return;
    }
    const {bulkActionID, onyxData} = buildBulkActionOnyxData(action);
    const jsonQuery = allMatchingQuery.jsonQuery;
    const excludedTransactionIDList = allMatchingQuery.excludedTransactionIDList.join(',');
    const transactionIDList = Object.keys(rowsCheckedInExcludedGroups).join(',');
    switch (action) {
        case CONST.SEARCH.BULK_ACTION_TYPES.HOLD:
            write(WRITE_COMMANDS.QUEUE_BULK_HOLD_EXPENSES, {jsonQuery, comment, bulkActionID, excludedTransactionIDList, transactionIDList}, onyxData);
            break;
        case CONST.SEARCH.BULK_ACTION_TYPES.REJECT:
            write(WRITE_COMMANDS.QUEUE_BULK_REJECT_EXPENSES, {jsonQuery, comment: getParsedComment(comment), bulkActionID, excludedTransactionIDList, transactionIDList}, onyxData);
            break;
        default:
            write(WRITE_COMMANDS.QUEUE_BULK_UNHOLD_EXPENSES, {jsonQuery, bulkActionID, excludedTransactionIDList, transactionIDList}, onyxData);
    }
}

/** Moves every report matching the search query that the user can move to the given workspace. */
function queueBulkChangeReportPolicy(jsonQuery: string, policyID: string) {
    const {bulkActionID, onyxData} = buildBulkActionOnyxData(CONST.SEARCH.BULK_ACTION_TYPES.CHANGE_WORKSPACE);
    write(WRITE_COMMANDS.QUEUE_BULK_CHANGE_REPORT_POLICY, {jsonQuery, policyID, bulkActionID}, onyxData);
}

/**
 * Queues a bulk approval for every report matching the given search query. The backend pages through all matches itself,
 * so this covers reports beyond the currently loaded page(s) when "Select all" is checked in Search.
 */
function queueBulkApproveReports(jsonQuery: string) {
    const {bulkActionID, onyxData} = buildBulkActionOnyxData(CONST.SEARCH.BULK_ACTION_TYPES.APPROVE);
    write(WRITE_COMMANDS.QUEUE_BULK_APPROVE_REPORTS, {jsonQuery, bulkActionID}, onyxData);
}

/**
 * Queues a bulk unapprove for every report matching the given search query. The backend pages through all matches itself,
 * so this covers reports beyond the currently loaded page(s) when "Select all" is checked in Search.
 */
function queueBulkUnapproveReports(jsonQuery: string) {
    const {bulkActionID, onyxData} = buildBulkActionOnyxData(CONST.SEARCH.BULK_ACTION_TYPES.UNAPPROVE);
    write(WRITE_COMMANDS.QUEUE_BULK_UNAPPROVE_REPORT, {jsonQuery, bulkActionID}, onyxData);
}

/**
 * Queues a bulk submit for every report matching the given search query. The backend pages through all matches itself,
 * so this covers reports beyond the currently loaded page(s) when "Select all" is checked in Search.
 */
function queueBulkSubmitReports(jsonQuery: string) {
    const {bulkActionID, onyxData} = buildBulkActionOnyxData(CONST.SEARCH.BULK_ACTION_TYPES.SUBMIT);
    write(WRITE_COMMANDS.QUEUE_BULK_SUBMIT_REPORTS, {jsonQuery, bulkActionID}, onyxData);
}

/** Queues a delete for every report matching the search query that the user can delete. */
function queueBulkDeleteReports(jsonQuery: string) {
    const {bulkActionID, onyxData} = buildBulkActionOnyxData(CONST.SEARCH.BULK_ACTION_TYPES.DELETE);
    write(WRITE_COMMANDS.QUEUE_BULK_DELETE_REPORTS, {jsonQuery, bulkActionID}, onyxData);
}

/** Queues a delete for every expense matching the search query that the user can delete. */
function queueBulkDeleteExpenses(jsonQuery: string, excludedTransactionIDList: string[]) {
    const {bulkActionID, onyxData} = buildBulkActionOnyxData(CONST.BULK_ACTION.DELETE_EXPENSES);
    write(WRITE_COMMANDS.QUEUE_BULK_DELETE_EXPENSES, {jsonQuery, bulkActionID, excludedTransactionIDList: excludedTransactionIDList.join(',')}, onyxData);
}

/**
 * Queues a manual bulk "Mark as exported" for every report matching the given search query on the given connection.
 * The backend pages through all matches itself, so this covers reports beyond the currently loaded page(s) when
 * "Select all" is checked in Search. connectionName scopes the resolved reports to a single accounting connection,
 * since the button is per-integration and must never mix connections. qboIntegrationAlias further disambiguates an
 * Intuit Enterprise Suite connection from a regular QBO connection, since both share the same connectionName.
 */
function queueBulkMarkAsExported(jsonQuery: string, connectionName: ConnectionName, qboIntegrationAlias?: QueueBulkMarkAsExportedParams['qboIntegrationAlias']) {
    write(WRITE_COMMANDS.QUEUE_BULK_MARK_AS_EXPORTED, {jsonQuery, connectionName, qboIntegrationAlias});
}

/** Export templates pre-grouped for the Export menus: each group is sorted alphabetically and rendered with a divider between groups */
type ExportTemplateGroups = {
    /** Custom templates (custom integrations + account/policy in-app templates) */
    customTemplates: ExportTemplate[];
    /** Default templates (expense/report level exports, and optionally the basic export) */
    defaultTemplates: ExportTemplate[];
};

/**
 * Collates the export templates available to the user from their account, policy, and custom integrations templates
 * @param integrationsExportTemplates - The user's custom integrations export templates
 * @param csvExportLayouts - The user's custom account level export templates
 * @param localeCompare - Locale-aware string comparison function used to sort each group alphabetically
 * @param policy - The user's policy
 * @param includeReportLevelExport - Whether to include the report level export template
 * @param includeBasicExport - Whether to include the basic export (CSV download) template in the default group
 * @param includeMultipleTaxExport - Whether to include the Canadian Multiple Tax Export template. Defaults to whether the given policy outputs in CAD, so callers that
 * export across several workspaces (e.g. a bulk selection in Search) can instead pass whether every selected workspace outputs in CAD.
 * @param includeReconciliationAllExpenses - Whether to include the Reconciliation - All Expenses template. Defaults to whether the current user is a workspace or card admin of the given policy
 * and that policy has a card product enabled. Callers that export across several workspaces can instead pass whether any such workspace qualifies.
 * @returns The export templates pre-grouped into the custom group and the default group, each sorted alphabetically
 */
function getExportTemplates(
    integrationsExportTemplates: ExportTemplate[],
    csvExportLayouts: Record<string, ExportTemplate>,
    translate: LocalizedTranslate,
    localeCompare: LocaleContextProps['localeCompare'],
    policy?: Policy,
    includeReportLevelExport = true,
    includeBasicExport = false,
    includeMultipleTaxExport = policy?.outputCurrency === CONST.CURRENCY.CAD,
    includeReconciliationAllExpenses = isAdminOfCardEnabledPolicy(policy),
): ExportTemplateGroups {
    // Helper function to normalize template data into consistent ExportTemplate format
    const normalizeTemplate = (
        templateName: string,
        template: Pick<ExportTemplate, 'name'> & Partial<ExportTemplate>,
        type: ValueOf<typeof CONST.EXPORT_TEMPLATE_TYPES>,
        description = '',
        policyID?: string,
    ): ExportTemplate => ({
        ...template,
        templateName,
        description,
        policyID,
        type,
    });

    // By default, we always include the expense level export template
    const exportTemplates: ExportTemplate[] = [
        normalizeTemplate(CONST.REPORT.EXPORT_OPTIONS.EXPENSE_LEVEL_EXPORT, {name: translate('export.expenseLevelExport')}, CONST.EXPORT_TEMPLATE_TYPES.INTEGRATIONS),
    ];

    // Conditionally include the report level export template
    if (includeReportLevelExport) {
        exportTemplates.push(normalizeTemplate(CONST.REPORT.EXPORT_OPTIONS.REPORT_LEVEL_EXPORT, {name: translate('export.reportLevelExport')}, CONST.EXPORT_TEMPLATE_TYPES.INTEGRATIONS));
    }

    // The Canadian Multiple Tax Export template is only relevant to workspaces that output in CAD, so it's hidden for every other currency
    if (includeMultipleTaxExport) {
        exportTemplates.push(normalizeTemplate(CONST.REPORT.EXPORT_OPTIONS.MULTIPLE_TAX_EXPORT, {name: translate('export.multipleTaxExport')}, CONST.EXPORT_TEMPLATE_TYPES.INTEGRATIONS));
    }

    // Workspace and card admins get this template so they can complete month-end accruals from NewDot, including Card Statements
    if (includeReconciliationAllExpenses) {
        exportTemplates.push(
            normalizeTemplate(CONST.REPORT.EXPORT_OPTIONS.RECONCILIATION_ALL_EXPENSES, {name: translate('export.reconciliationAllExpenses')}, CONST.EXPORT_TEMPLATE_TYPES.INTEGRATIONS),
        );
    }

    // Conditionally include the basic export (CSV download) template so it's sorted alphabetically alongside the other default templates
    if (includeBasicExport) {
        exportTemplates.push(normalizeTemplate(CONST.REPORT.EXPORT_OPTIONS.DOWNLOAD_CSV, {name: translate('export.basicExport')}, CONST.EXPORT_TEMPLATE_TYPES.INTEGRATIONS));
    }

    // Collate a list of the user's account level in-app export templates, excluding the Default CSV template
    const accountInAppTemplates = Object.entries(csvExportLayouts ?? {})
        .filter(([, layout]) => layout.name !== CONST.REPORT.EXPORT_OPTION_LABELS.DEFAULT_CSV)
        .map(([templateName, layout]) => normalizeTemplate(templateName, layout, CONST.EXPORT_TEMPLATE_TYPES.IN_APP));

    // If we have a policy, collate a list of the policy-level in-app export templates
    const policyInAppTemplates = policy
        ? Object.entries(policy.exportLayouts ?? {}).map(([templateName, layout]) => normalizeTemplate(templateName, layout, CONST.EXPORT_TEMPLATE_TYPES.IN_APP, policy.name, policy.id))
        : [];

    // Update the integrations export templates to include the name, description, policyID, and type
    const integrationsTemplates = integrationsExportTemplates.map((template) => normalizeTemplate(template.name, template, CONST.EXPORT_TEMPLATE_TYPES.INTEGRATIONS));

    // Custom templates (custom integrations + account/policy in-app templates), sorted alphabetically by name
    const customTemplates = [...integrationsTemplates, ...accountInAppTemplates, ...policyInAppTemplates].sort((first, second) => localeCompare(first.name, second.name));

    // Default templates (expense/report level and optionally basic export), sorted alphabetically by name
    const defaultTemplates = [...exportTemplates].sort((first, second) => localeCompare(first.name, second.name));

    return {customTemplates, defaultTemplates};
}

/**
 * Updates the form values for the advanced filters search form.
 */
function updateAdvancedFilters(values: Nullable<Partial<FormOnyxValues<typeof ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM>>>, shouldUseOnyxSetMethod = false) {
    if (shouldUseOnyxSetMethod) {
        Onyx.set(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM, values);
        return;
    }
    Onyx.merge(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM, values);
}

/**
 * Sets whether the search query should be displayed in the search input field
 */
function setSearchContext(shouldShowSearchQuery: boolean) {
    Onyx.set(ONYXKEYS.SEARCH_CONTEXT, {shouldShowSearchQuery});
}

/** Stores the reports selected for the Search Merge Reports flow so the selection survives app refreshes. */
function setSearchMergeReportIDs(reportIDs: string[] | null) {
    return Onyx.set(ONYXKEYS.SEARCH_MERGE_REPORT_IDS, reportIDs);
}

/**
 * For Expense reports, user can choose both expense and transaction, in this case we need to check for both selected reports and transactions
 * This function checks if all remaining selected transactions (not included in selectedReports) are eligible for bulk pay
 */
function shouldShowBulkOptionForRemainingTransactions(selectedTransactions: SelectedTransactions, selectedReportIDs?: string[], transactionKeys?: string[]) {
    if (!selectedTransactions || isEmpty(selectedTransactions)) {
        return true;
    }
    const selectedReportIDSet = new Set(selectedReportIDs);
    const neededFilterTransactions = transactionKeys?.filter(
        (transactionIDKey) => selectedTransactions[transactionIDKey]?.reportID && !selectedReportIDSet.has(selectedTransactions[transactionIDKey]?.reportID),
    );
    if (!neededFilterTransactions?.length) {
        return true;
    }

    return neededFilterTransactions.every((transactionIDKey) => selectedTransactions[transactionIDKey].action === CONST.SEARCH.ACTION_TYPES.PAY);
}

/**
 * Checks if the current selected reports/transactions are eligible for bulk pay.
 */
function getPayOption(
    selectedReports: SelectedReports[],
    selectedTransactions: SelectedTransactions,
    lastPaymentMethods: OnyxEntry<LastPaymentMethod>,
    selectedReportIDs: string[],
    personalPolicyID: string | undefined,
) {
    const transactionKeys = Object.keys(selectedTransactions ?? {});
    const firstTransaction = selectedTransactions?.[transactionKeys.at(0) ?? ''];
    const getSelectedReportType = (report: SelectedReports | undefined) => report?.type ?? getReportType(report);
    const hasLastPaymentMethod =
        selectedReports.length > 0
            ? selectedReports.every((report) => !!getLastPolicyPaymentMethod(report.policyID, personalPolicyID, lastPaymentMethods))
            : transactionKeys.every((transactionIDKey) => !!getLastPolicyPaymentMethod(selectedTransactions[transactionIDKey].policyID, personalPolicyID, lastPaymentMethods));

    const firstReportType = getSelectedReportType(selectedReports.at(0));
    const shouldShowBulkPayOption =
        selectedReports.length > 0
            ? selectedReports.every((report) => report.canPay && getSelectedReportType(report) === firstReportType) &&
              shouldShowBulkOptionForRemainingTransactions(selectedTransactions, selectedReportIDs, transactionKeys)
            : transactionKeys.every(
                  (transactionIDKey) =>
                      selectedTransactions[transactionIDKey].action === CONST.SEARCH.ACTION_TYPES.PAY &&
                      getReportType(selectedTransactions[transactionIDKey].report) === getReportType(firstTransaction?.report),
              );

    return {
        shouldEnableBulkPayOption: shouldShowBulkPayOption,
        isFirstTimePayment: !hasLastPaymentMethod,
    };
}

/**
 * Checks if current menu item is a valid bulk pay option
 */
function isValidBulkPayOption(item: PopoverMenuItem) {
    if (!item.key) {
        return false;
    }
    return Object.values(CONST.PAYMENT_METHODS).some((paymentMethod) => paymentMethod === item.key) || isStandardIOUPaymentType(item.key);
}

/**
 * Handles the click event when user selects bulk pay action.
 * When triggering KYC for VBBA with a specific bank account selected, call setPendingPaymentAdditionalData
 * so that onSuccessfulKYC can pass the selected account methodID to confirmPayment.
 */
function handleBulkPayItemSelected(params: {
    item: PopoverMenuItem;
    triggerKYCFlow: (params: ContinueActionParams) => void;
    isAccountLocked: boolean;
    showLockedAccountModal: () => void;
    policy: OnyxEntry<Policy>;
    businessBankAccountOptions: BankAccountMenuItem[] | undefined;
    bankAccountList: OnyxEntry<BankAccountList>;
    activeAdminPolicies: Policy[];
    isUserValidated: boolean | undefined;
    isDelegateAccessRestricted: boolean;
    userBillingGracePeriodEnds: OnyxCollection<BillingGraceEndPeriod>;
    showDelegateNoAccessModal: () => void;
    amountOwed: OnyxEntry<number>;
    ownerBillingGracePeriodEnd: OnyxEntry<number>;
    confirmPayment?: (paymentType: PaymentMethodType | undefined, additionalData?: BulkPaySelectionData) => void;
    setPendingPaymentAdditionalData?: (data: BulkPaySelectionData | undefined) => void;
    currentUserAccountID: number;
    isOffline: boolean;
    showOfflineModal: () => void;
    areAllMatchingItemsSelected: boolean;
    verifyAccountAndResume: (retry?: () => void) => void;
    isBankPayBlockedForSelection?: boolean;
}) {
    const {
        item,
        triggerKYCFlow,
        isAccountLocked,
        showLockedAccountModal,
        policy,
        businessBankAccountOptions,
        bankAccountList,
        activeAdminPolicies,
        isUserValidated,
        isDelegateAccessRestricted,
        userBillingGracePeriodEnds,
        showDelegateNoAccessModal,
        confirmPayment,
        amountOwed,
        ownerBillingGracePeriodEnd,
        setPendingPaymentAdditionalData,
        currentUserAccountID,
        isOffline,
        showOfflineModal,
        areAllMatchingItemsSelected,
        verifyAccountAndResume,
        isBankPayBlockedForSelection,
    } = params;
    const {paymentType, policyFromPaymentMethod, policyFromContext, shouldSelectPaymentMethod} = getActivePaymentType(item.key, activeAdminPolicies, businessBankAccountOptions, policy?.id);
    // Early return if item is not a valid payment method and not a policy-based payment option
    if (!isValidBulkPayOption(item) && !policyFromPaymentMethod) {
        Log.info('[BulkPay] Dropping bulk pay: selected item is not a valid payment option', false, {itemKey: item.key});
        return;
    }

    // Check the menu key, not paymentType, because getActivePaymentType maps workspace and invoice keys to ELSEWHERE.
    if (isOffline && !canPayOffline(item.key, areAllMatchingItemsSelected)) {
        Log.info('[BulkPay] Blocking bulk pay: offline');
        deferModalPresentationAfterPopoverDismiss(showOfflineModal);
        return;
    }

    if (isDelegateAccessRestricted) {
        Log.info('[BulkPay] Blocking bulk pay: delegate access is restricted');
        deferModalPresentationAfterPopoverDismiss(showDelegateNoAccessModal);
        return;
    }

    if (isAccountLocked) {
        Log.info('[BulkPay] Blocking bulk pay: account is locked');
        deferModalPresentationAfterPopoverDismiss(showLockedAccountModal);
        return;
    }

    if (policy && shouldRestrictUserBillableActions(policy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserAccountID)) {
        Log.info('[BulkPay] Blocking bulk pay: billable actions are restricted', false, {policyID: policy.id});
        Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(policy?.id));
        return;
    }

    // A bank payment of this selection pays none of it, so explain why instead of asking for account validation or bank setup it would never use
    if (isBankPayBlockedForSelection && item.key !== CONST.IOU.PAYMENT_TYPE.ELSEWHERE) {
        Log.info('[BulkPay] Skipping account validation and bank setup: nothing is owed on the selected reports');
        confirmPayment?.(paymentType, item?.additionalData);
        return;
    }

    if (!isUserValidated && item.key !== CONST.IOU.PAYMENT_TYPE.ELSEWHERE) {
        Log.info('[BulkPay] Blocking bulk pay: user is not validated, redirecting to account verification');
        // Store the pending bulk pay so it resumes after the user validates, instead of being dropped on the way to the magic-code screen.
        verifyAccountAndResume(() => handleBulkPayItemSelected({...params, isUserValidated: true}));
        return;
    }

    // The pay menu can offer any open business bank account the admin has access to, not only the one linked to
    // the policy, so when a specific open account is selected we pay with it directly instead of gating on the
    // KYC wall, which only accepts the policy-linked account and would bounce the user to the bank account setup.
    const selectedBankAccountID = (item?.additionalData as BulkPaySelectionData | undefined)?.bankAccountID;
    const selectedBankAccountData = selectedBankAccountID ? bankAccountList?.[selectedBankAccountID]?.accountData : undefined;

    if (
        item.key === CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT &&
        selectPartiallySetupBankAccount({accountData: selectedBankAccountData, methodID: selectedBankAccountID, policy: policyFromPaymentMethod ?? policyFromContext})
    ) {
        return;
    }

    const isPayingWithSelectedOpenBusinessBankAccount =
        item.key === CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT &&
        selectedBankAccountData?.type === CONST.BANK_ACCOUNT.TYPE.BUSINESS &&
        selectedBankAccountData?.state === CONST.BANK_ACCOUNT.STATE.OPEN;

    if ((!!policyFromPaymentMethod || shouldSelectPaymentMethod) && item.key !== CONST.IOU.PAYMENT_TYPE.ELSEWHERE && !isPayingWithSelectedOpenBusinessBankAccount) {
        Log.info('[BulkPay] Routing bulk pay through the KYC wall', false, {
            itemKey: item.key,
            policyID: (policyFromPaymentMethod ?? policyFromContext)?.id,
            selectedBankAccountID,
            selectedBankAccountState: selectedBankAccountData?.state,
        });
        setPendingPaymentAdditionalData?.(item?.additionalData as BulkPaySelectionData | undefined);
        triggerKYCFlow({
            event: undefined,
            iouPaymentType: paymentType,
            paymentMethod: item.key,
            policy: policyFromPaymentMethod ?? policyFromContext,
            personalBankAccountOnSuccessFallbackRoute: paymentType === CONST.IOU.PAYMENT_TYPE.EXPENSIFY || paymentType === CONST.IOU.PAYMENT_TYPE.VBBA ? ROUTES.ENABLE_PAYMENTS : undefined,
        });

        return;
    }

    confirmPayment?.(paymentType as PaymentMethodType, item?.additionalData as BulkPaySelectionData | undefined);
}

/**
 * Return true if selected reports/transactions have the same USD currency.
 */
function isCurrencySupportWalletBulkPay(selectedReports: SelectedReports[], selectedTransactions: SelectedTransactions) {
    return selectedReports?.length > 0
        ? Object.values(selectedReports).every((report) => isCurrencySupportedForGlobalReimbursement(report?.currency))
        : Object.values(selectedTransactions).every((transaction) => isCurrencySupportedForGlobalReimbursement(transaction.currency));
}

/**
 * Return the payment params for paying invoice reports on Search.
 */
function getPayMoneyOnSearchInvoiceParams(policyID: string | undefined, payAsBusiness?: boolean, methodID?: number, paymentMethod?: PaymentMethod): Partial<PaymentData> {
    const invoiceParams: Partial<PaymentData> = {
        policyID,
        payAsBusiness,
    };
    if (paymentMethod === CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT) {
        invoiceParams.bankAccountID = methodID;
    }

    if (paymentMethod === CONST.PAYMENT_METHODS.DEBIT_CARD) {
        invoiceParams.fundID = methodID;
    }

    return invoiceParams;
}

/**
 * Return the total amount of selected transactions/reports.
 */
function getTotalFormattedAmount(
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    selectedReports: SelectedReports[],
    selectedTransactions: SelectedTransactions,
    currency?: string,
): string {
    const transactionKeys = Object.keys(selectedTransactions ?? {});
    const totalAmount =
        selectedReports.length > 0
            ? selectedReports.reduce((acc, report) => acc + (Math.abs(report.total) ?? 0), 0)
            : transactionKeys.reduce((acc, transactionIdKey) => acc + (Math.abs(selectedTransactions[transactionIdKey].amount) ?? 0), 0);
    const formattedAmount = convertToDisplayString(totalAmount, currency);
    return formattedAmount ?? '';
}

/* Optimistically sets the data necessary to show the transaction thread report right away if user opens it from the Search tab.
 *
 * When we open a transaction thread from the Search tab we already have all necessary information to show its preview without waiting for OpenReport API call to be finished.
 * So we generate necessary data optimistically: parent report, parent report action, transaction, and transaction thread report.
 * This way we provide users instant responsiveness when clicking search results.
 *
 * Note: we don't create anything new, we just optimistically generate the data that we know will be returned by API.
 */
function setOptimisticDataForTransactionThreadPreview(
    item: TransactionListItemType,
    transactionPreviewData: TransactionPreviewData,
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'],
    delegateAccountID: number | undefined,
    IOUTransactionID?: string,
) {
    const {reportID, report, amount, currency, transactionID, created, from} = item;
    const policyID = report?.policyID;
    const moneyRequestReportActionID = item?.reportAction?.reportActionID;
    const {hasParentReport, hasParentReportAction, hasTransaction, hasTransactionThreadReport} = transactionPreviewData;
    const onyxUpdates: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION>> = [];

    // Set optimistic parent report
    if (!hasParentReport && report) {
        onyxUpdates.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: report,
        });
    }

    // Set optimistic parent report action
    if (!hasParentReportAction && moneyRequestReportActionID && moneyRequestReportActionID !== '0') {
        const optimisticIOUAction = buildOptimisticIOUReportAction({
            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            amount,
            currency,
            comment: '',
            participants: [],
            transactionID,
            iouReportID: reportID,
            created,
            reportActionID: moneyRequestReportActionID,
            delegateAccountIDParam: delegateAccountID,
            getCurrencyDecimals,
        });
        optimisticIOUAction.pendingAction = undefined;
        optimisticIOUAction.actorAccountID = from?.accountID;
        onyxUpdates.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {[optimisticIOUAction.reportActionID]: {childReportID: IOUTransactionID, ...optimisticIOUAction}},
        });
    }

    // Set optimistic transaction
    if (!hasTransaction) {
        onyxUpdates.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: getTransactionFromTransactionListItem(item),
        });
    }

    // Set optimistic transaction thread report
    if (!hasTransactionThreadReport) {
        setOptimisticTransactionThread(IOUTransactionID, reportID, moneyRequestReportActionID, policyID);
    }

    Onyx.update(onyxUpdates);
}

/**
 * Shows a report with several expenses, opened from the search results, with the data the results already hold, while OpenReport is still loading.
 * Like setOptimisticDataForTransactionThreadPreview does for a single expense, nothing new is created: the OpenReport response replaces this data.
 * Only a report whose results hold its actions and all of its expenses is copied.
 */
function setReportDataFromSearchResults(reportID: string, data: SearchResultDataType, transactionKeys: Array<`${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}`>) {
    const report = data[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
    const reportActions = data[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`];

    // One expense opens as that expense, two make the page call OpenReport twice, and a part of the expenses would contradict the report total
    if (!report || !reportActions || transactionKeys.length < 3 || transactionKeys.length !== report.transactionCount) {
        return;
    }

    const onyxUpdates: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: report,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: reportActions,
        },
    ];

    // Holds whether the report is archived, which decides some of its actions
    const reportNameValuePairs = data[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`];
    if (reportNameValuePairs) {
        onyxUpdates.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`,
            value: reportNameValuePairs,
        });
    }

    for (const transactionKey of transactionKeys) {
        const transaction = data[transactionKey];
        onyxUpdates.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: transactionKey,
            value: getTransactionFromTransactionListItem(transaction),
        });

        const violations = data[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`];
        if (violations) {
            onyxUpdates.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`,
                value: violations,
            });
        }
    }

    Onyx.update(onyxUpdates);
}

export {
    queueBulkExpenseAction,
    setReportDataFromSearchResults,
    saveSearchFilters,
    parseExpenseFilters,
    saveSearch,
    seedMyExpensesSearch,
    getMyExpensesSeedQuery,
    getMyExpensesSeedSavedSearchID,
    search,
    markInFlightSearchRequestsStale,
    getFooterConvertedAmounts,
    clearFooterConversion,
    rejectMoneyRequestsOnSearch,
    rejectExpenseReportsOnSearch,
    exportSearchItemsToCSV,
    queueExportSearchItemsToCSV,
    queueExportSearchWithTemplate,
    queueBulkPayReports,
    queueBulkApproveReports,
    queueBulkUnapproveReports,
    queueBulkSubmitReports,
    queueBulkChangeReportPolicy,
    queueBulkDeleteReports,
    queueBulkDeleteExpenses,
    queueBulkMarkAsExported,
    updateAdvancedFilters,
    setSearchContext,
    setSearchMergeReportIDs,
    deleteSavedSearch,
    getSearchPayOnyxData,
    getChatReportWithFallback,
    getSearchApproveOnyxData,
    getSearchUnapproveOnyxData,
    handleActionButtonPress,
    doesSearchActionUsePressTimeInputs,
    submitMoneyRequestOnSearch,
    openSearchPage as openSearch,
    openBulkChangeApproverPage,
    getLastPolicyPaymentMethod,
    getLastPolicyBankAccountID,
    exportToIntegrationOnSearch,
    getPayOption,
    handleBulkPayItemSelected,
    isCurrencySupportWalletBulkPay,
    getExportTemplates,
    getReportType,
    getTotalFormattedAmount,
    getExpenseReportIDs,
    setOptimisticDataForTransactionThreadPreview,
    getPayMoneyOnSearchInvoiceParams,
    handlePreventSearchAPI,
    openSearchCardFiltersPage,
    openSearchCategoryFiltersPage,
    openSearchTagFiltersPage,
    openSearchUserFiltersPage,
    ALL_POLICY_IDS_KEY,
    setSearchTagFiltersPagination,
    setSearchUserFiltersState,
    getPolicyFromSearchSnapshot,
    getReportFromSearchSnapshot,
    getReportActionsFromSearchSnapshot,
    isStandardIOUPaymentType,
    resolveSearchPayPaymentMethod,
    markPageRequestedSearch,
    isFirstPageSearchInFlight,
    consumePageRequestedSearch,
    hasInFlightSearch,
    waitForInFlightSearch,
    clearPageRequestedSearch,
};
export type {TransactionPreviewData};
