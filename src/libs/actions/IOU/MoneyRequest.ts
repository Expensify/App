import type {LocalizedTranslate, LocaleContextProps} from '@components/LocaleContextProvider';
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import {WRITE_COMMANDS} from '@libs/API/types';
import DateUtils from '@libs/DateUtils';
import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import {getGPSRoutes, getGPSWaypoints} from '@libs/GPSDraftDetailsUtils';
import {getExistingTransactionID, shouldDeferAutoSubmitForBatchItem} from '@libs/IOUUtils';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';
import {roundToTwoDecimalPlaces} from '@libs/NumberUtils';
import {getParticipantsOption, getReportOption} from '@libs/OptionsListUtils';
import {getCustomUnitID} from '@libs/PerDiemRequestUtils';
import {getPersonalDetail} from '@libs/PersonalDetailsStore';
import {getPersonalDetailByEmail} from '@libs/PersonalDetailsUtils';
import {addSMSDomainIfPhoneNumber} from '@libs/PhoneNumber';
import {getDistanceRateCustomUnit, getPerDiemCustomUnit, isTaxTrackingEnabled, resolveCurrentTaxCode} from '@libs/PolicyUtils';
import {
    getChatReportFromMoneyRequestReport,
    getTransactionDetails,
    isInvoiceRoom,
    isMoneyRequestReport,
    isOneOnOneChat,
    isPolicyExpenseChat as isPolicyExpenseChatReportUtil,
    isSelfDM,
} from '@libs/ReportUtils';
import type {OptionData} from '@libs/ReportUtils';
import {startSpan} from '@libs/telemetry/activeSpans';
import {logReceiptSubmitted} from '@libs/telemetry/ReceiptObservability';
import {
    getDefaultTaxCode,
    getDistanceInMeters,
    getDistanceRateTaxUpdates,
    getIsFromGlobalCreate,
    isDistanceRequest,
    isExpenseUnreported,
    isMapDistanceRequest,
    isOdometerDistanceRequest as isOdometerDistanceRequestTransactionUtils,
} from '@libs/TransactionUtils';
import {getRouteDistanceMetersMatchingQuantity} from '@libs/TransactionUtils/hasManualMapDistanceOverride';
import {isInvalidMerchantValue} from '@libs/ValidationUtils';

import type {ReceiptFile} from '@pages/iou/request/step/IOURequestStepScan/types';

import {getDefaultP2PMileageRate, setTransactionReport} from '@userActions/Transaction';
import {getRemoveDraftTransactionsByIDsData, removeDraftTransactionsByIDs} from '@userActions/TransactionEdit';

import type {IOURequestType} from '@src/CONST';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {
    GpsDraftDetails,
    IntroSelected,
    LastSelectedDistanceRates,
    PersonalDetailsList,
    Policy,
    QuickAction,
    RecentWaypoint,
    Report,
    ReportAction,
    ReportNameValuePairs,
    Rule,
    Transaction,
    TransactionViolation,
} from '@src/types/onyx';
import type {ReportAttributesDerivedValue} from '@src/types/onyx/DerivedValues';
import type {Accountant, Attendee, Participant} from '@src/types/onyx/IOU';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type {Unit} from '@src/types/onyx/Policy';
import type {Comment, Receipt, SplitShares} from '@src/types/onyx/Transaction';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {Locale as DateFnsLocale} from 'date-fns';
import type {NullishDeep, OnyxCollection, OnyxEntry, OnyxMultiSetInput} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {format} from 'date-fns';
import Onyx from 'react-native-onyx';

import type {NewTransactionFlagScope} from './PendingNewTransactions';
import type BasePolicyParams from './types/BasePolicyParams';
import type {GPSPoint as GpsPoint} from './types/TrackExpenseTransactionParams';

import {commitRequestMoney, commitTrackExpense, planRequestMoney, planTrackExpense} from './TrackExpense';

type CreateTransactionParams = {
    transactions: Transaction[];
    iouType: string;
    report: OnyxEntry<Report>;
    currentUserAccountID: number;
    currentUserEmail?: string;
    currentUserPersonalDetails: CurrentUserPersonalDetails;
    shouldGenerateTransactionThreadReport: boolean;
    isASAPSubmitBetaEnabled: boolean;
    transactionViolations?: OnyxCollection<TransactionViolation[]>;
    quickAction: OnyxEntry<QuickAction>;
    policyRecentlyUsedCurrencies?: string[];
    introSelected?: IntroSelected;
    files: ReceiptFile[];
    participant: Participant;
    gpsPoint?: GpsPoint;
    policyParams?: BasePolicyParams;
    billable?: boolean;
    reimbursable?: boolean;
    allTransactionDrafts: OnyxCollection<Transaction>;
    isSelfTourViewed: boolean;
    personalDetails: OnyxEntry<PersonalDetailsList>;
    recentWaypoints: OnyxEntry<RecentWaypoint[]>;
    optimisticTransactionIDs: string[];
    optimisticChatReportID: string | undefined;
    currentUserLocalCurrency: string | undefined;
    isDraftChatReport: boolean;
    isTrackIntentUser: boolean | undefined;
    delegateAccountID: number | undefined;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    conciergeChat: OnyxEntry<Report>;
    rules: OnyxCollection<Rule>;
    personalDetailsByLogins: PersonalDetailsByLogin;
    isVendorMatchingBetaEnabled: boolean | undefined;

    /** All RNVPs, used to find the report to add the expense to and to recalculate its title when the title is a formula */
    allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
};

type SetMoneyRequestCommuterExclusionFieldsParams = {
    transactionID: string;
    transaction: OnyxEntry<Transaction>;
    policy: OnyxEntry<Policy>;

    /** Whether the expense is being created on a workspace chat. Commuter exclusions only apply to workspace expenses */
    isPolicyExpenseChat: boolean;
    customUnitRateID: string;
    routeDistanceMeters: number;
    distanceUnit: Unit;
    translate: LocaleContextProps['translate'];
    toLocaleDigit: LocaleContextProps['toLocaleDigit'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    personalPolicyOutputCurrency?: string;
};

function createTransaction({
    transactions,
    iouType,
    report,
    currentUserAccountID,
    currentUserEmail,
    currentUserPersonalDetails,
    shouldGenerateTransactionThreadReport,
    isASAPSubmitBetaEnabled,
    transactionViolations,
    quickAction,
    policyRecentlyUsedCurrencies,
    introSelected,
    files,
    participant,
    gpsPoint,
    policyParams,
    billable,
    reimbursable = true,
    allTransactionDrafts,
    isSelfTourViewed,
    personalDetails,
    recentWaypoints,
    optimisticTransactionIDs,
    optimisticChatReportID,
    currentUserLocalCurrency,
    isDraftChatReport,
    isTrackIntentUser,
    delegateAccountID,
    formatPhoneNumber,
    getCurrencyDecimals,
    conciergeChat,
    rules,
    personalDetailsByLogins,
    isVendorMatchingBetaEnabled,
    allReportNameValuePairs,
}: CreateTransactionParams) {
    const draftTransactionIDs = Object.keys(allTransactionDrafts ?? {});
    const isExpenseReport = isMoneyRequestReport(report);
    let existingIOUReport: Report | undefined;
    let existingReportPreviewAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW> | undefined;
    const newTransactionFlagScope: NewTransactionFlagScope = new Map();

    for (const [index, receiptFile] of files.entries()) {
        const transaction = transactions.find((item) => item.transactionID === receiptFile.transactionID);
        const nextFile = files.at(index + 1);
        const nextTransaction = nextFile ? transactions.find((item) => item.transactionID === nextFile.transactionID) : undefined;
        const shouldDeferAutoSubmit = shouldDeferAutoSubmitForBatchItem({
            nextTransaction,
            hasNextItem: !!nextFile,
            isFromExistingReport: isExpenseReport,
            isASAPSubmitBetaEnabled,
        });
        const receipt: Receipt = receiptFile.file ?? {};
        receipt.source = receiptFile.source;
        receipt.state = CONST.IOU.RECEIPT_STATE.SCAN_READY;
        const policy = policyParams?.policy;
        const defaultTaxCode = getDefaultTaxCode(policy, transaction);
        const taxCode = resolveCurrentTaxCode(policy, (transaction?.taxCode ? transaction.taxCode : defaultTaxCode) ?? '');
        const taxAmount = transaction?.taxAmount ?? 0;
        const optimisticTransactionID = optimisticTransactionIDs.at(index);
        const submittedCommand = iouType === CONST.IOU.TYPE.TRACK && report ? WRITE_COMMANDS.TRACK_EXPENSE : WRITE_COMMANDS.REQUEST_MONEY;
        logReceiptSubmitted({
            receiptTraceId: receipt.receiptTraceId,
            draftTransactionID: receiptFile.transactionID,
            transactionID: optimisticTransactionID ?? receiptFile.transactionID,
            command: submittedCommand,
            iouType,
        });
        if (iouType === CONST.IOU.TYPE.TRACK && report) {
            const trackExpensePlan = planTrackExpense({
                report,
                existingIOUReport,
                existingReportPreviewAction,
                isDraftPolicy: false,
                isDraftChatReport,
                existingTransaction: transaction,
                existingTransactionDraft: allTransactionDrafts?.[CONST.IOU.OPTIMISTIC_TRANSACTION_ID],
                participantParams: {
                    payeeEmail: currentUserEmail,
                    payeeAccountID: currentUserAccountID,
                    participant,
                },
                transactionParams: {
                    amount: 0,
                    currency: transaction?.currency ?? 'USD',
                    created: transaction?.created,
                    receipt,
                    billable,
                    reimbursable,
                    gpsPoint,
                    taxCode,
                    taxAmount,
                    isFromGlobalCreate: getIsFromGlobalCreate(transaction),
                },
                policyParams: policyParams ?? {},
                draftTransactionIDs,
                isASAPSubmitBetaEnabled,
                currentUser: {
                    accountID: currentUserAccountID,
                    email: currentUserEmail ?? '',
                },
                currentUserPersonalDetails,
                introSelected,
                conciergeChat,
                quickAction,
                recentWaypoints,
                isSelfTourViewed,
                optimisticChatReportID,
                optimisticTransactionID,
                currentUserLocalCurrency,
                delegateAccountID,
                reportActionsList: undefined,
                getCurrencyDecimals,
                rules,
                personalDetailsByLogins,
                shouldDeferAutoSubmit,
            });
            if (trackExpensePlan) {
                commitTrackExpense(trackExpensePlan);
            }
            existingIOUReport = trackExpensePlan?.iouReport;
            existingReportPreviewAction = trackExpensePlan?.reportPreviewAction;
        } else {
            const existingTransactionID = getExistingTransactionID(transaction?.linkedTrackedExpenseReportAction);
            const existingTransactionDraft = existingTransactionID ? allTransactionDrafts?.[existingTransactionID] : undefined;

            const requestMoneyPlan = planRequestMoney({
                isVendorMatchingBetaEnabled,
                report,
                existingIOUReport,
                existingReportPreviewAction,
                participantParams: {
                    payeeEmail: currentUserEmail,
                    payeeAccountID: currentUserAccountID,
                    participant,
                },
                policyParams: policyParams ?? {},
                gpsPoint,
                transactionParams: {
                    amount: 0,
                    attendees: transaction?.comment?.attendees,
                    currency: transaction?.currency ?? 'USD',
                    created: transaction?.created ?? '',
                    merchant: '',
                    receipt,
                    billable,
                    reimbursable,
                    taxCode,
                    taxAmount,
                    isFromGlobalCreate: getIsFromGlobalCreate(transaction),
                },
                draftTransactionIDs,
                shouldGenerateTransactionThreadReport,
                shouldDeferAutoSubmit,
                newTransactionFlagScope,
                isASAPSubmitBetaEnabled,
                currentUserAccountIDParam: currentUserAccountID,
                currentUserEmailParam: currentUserEmail ?? '',
                transactionViolations,
                quickAction,
                policyRecentlyUsedCurrencies: policyRecentlyUsedCurrencies ?? [],
                existingTransactionDraft,
                existingTransaction: transaction,
                isSelfTourViewed,
                conciergeChat,
                personalDetails,
                optimisticChatReportID,
                optimisticTransactionID,
                isTrackIntentUser,
                delegateAccountID,
                formatPhoneNumber,
                getCurrencyDecimals,
                rules,
                personalDetailsByLogins,
                currentUserPersonalDetails,
                allReportNameValuePairs,
            });
            if (requestMoneyPlan) {
                commitRequestMoney(requestMoneyPlan);
            }
            existingIOUReport = requestMoneyPlan?.iouReport;
            existingReportPreviewAction = requestMoneyPlan?.reportPreviewAction;
        }
    }
}

type GetMoneyRequestParticipantOptionsParams = {
    currentUserAccountID: number;
    report: OnyxEntry<Report>;
    policy: OnyxEntry<Policy>;
    personalDetails: OnyxEntry<PersonalDetailsList>;
    conciergeReportID: string | undefined;
    privateIsArchived: boolean | undefined;
    rules: OnyxCollection<Rule>;
    reportAttributesDerived: ReportAttributesDerivedValue['reports'] | undefined;
    reportDraft: OnyxEntry<Report> | undefined;
    translate: LocalizedTranslate;
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    dateFnsLocale: DateFnsLocale | undefined;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
};

function getMoneyRequestParticipantOptions({
    currentUserAccountID,
    report,
    policy,
    personalDetails,
    conciergeReportID,
    privateIsArchived,
    rules,
    reportAttributesDerived,
    reportDraft,
    translate,
    convertToDisplayString,
    dateFnsLocale,
    formatPhoneNumber,
}: GetMoneyRequestParticipantOptionsParams): Array<Participant | OptionData> {
    const selectedParticipants = getMoneyRequestParticipantsFromReport(report, currentUserAccountID);
    return selectedParticipants.map((participant) => {
        const participantAccountID = participant?.accountID ?? CONST.DEFAULT_NUMBER_ID;
        return participantAccountID
            ? getParticipantsOption(participant, personalDetails, translate, formatPhoneNumber)
            : getReportOption({
                  participant,
                  privateIsArchived,
                  policy,
                  personalDetails,
                  conciergeReportID,
                  reportAttributesDerived,
                  reportDraft,
                  currentUserAccountID,
                  localize: {
                      translate,
                      dateFnsLocale,
                      convertToDisplayString,
                      formatPhoneNumber,
                  },
                  rules,
                  // Passing pendingDeleteMemberAccountIDs as undefined is intentional, getMoneyRequestParticipantsFromReport only report-backs policy expense chats, self DMs and invoice rooms.
                  pendingDeleteMemberAccountIDs: undefined,
              });
    });
}

type InitMoneyRequestParams = {
    reportID: string;
    policy?: OnyxEntry<Policy>;
    personalPolicy: Pick<Policy, 'id' | 'type' | 'autoReporting' | 'outputCurrency'> | undefined;
    isFromGlobalCreate?: boolean;
    isFromFloatingActionButton?: boolean;
    currentIouRequestType?: IOURequestType | undefined;
    newIouRequestType: IOURequestType | undefined;
    report: OnyxEntry<Report>;
    parentReport: OnyxEntry<Report>;
    currentDate: string | undefined;
    overrideCurrency?: string;
    lastSelectedDistanceRates?: OnyxEntry<LastSelectedDistanceRates>;
    isTrackDistanceExpense?: boolean;
    hasOnlyPersonalPolicies: boolean;
    draftTransactionIDs?: string[];
    /** New manual expense flow only: seed the fresh transaction with participants so the embedded confirmation step's
     * auto-assign useEffect short-circuits and doesn't re-fire after a tab-switch cleanup. */
    defaultParticipants?: Participant[];
};

/**
 * Initialize expense info
 * @param reportID to attach the transaction to
 * @param policy
 * @param isFromGlobalCreate
 * @param iouRequestType one of manual/scan/distance
 * @param report the report to attach the transaction to
 * @param parentReport the parent report to attach the transaction to
 */
function initMoneyRequest({
    reportID,
    policy,
    personalPolicy,
    isFromGlobalCreate,
    isTrackDistanceExpense = false,
    isFromFloatingActionButton,
    currentIouRequestType,
    newIouRequestType,
    report,
    parentReport,
    currentDate,
    overrideCurrency,
    lastSelectedDistanceRates,
    hasOnlyPersonalPolicies,
    draftTransactionIDs,
    defaultParticipants,
}: InitMoneyRequestParams): Partial<Transaction> | undefined {
    // Generate a brand new transactionID
    const newTransactionID = CONST.IOU.OPTIMISTIC_TRANSACTION_ID;
    const currency = overrideCurrency ?? policy?.outputCurrency ?? personalPolicy?.outputCurrency ?? CONST.CURRENCY.USD;

    const created = currentDate ?? format(new Date(), 'yyyy-MM-dd');

    // We remove draft transactions created during multi scanning if there are some
    removeDraftTransactionsByIDs(draftTransactionIDs, true);

    // in case we have to re-init money request, but the IOU request type is the same with the old draft transaction,
    // we should keep most of the existing data by using the ONYX MERGE operation
    if (currentIouRequestType === newIouRequestType) {
        // Reset the explicit choice marker with the currency so recipient defaults can apply again.
        Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${newTransactionID}`, {
            reportID,
            isFromGlobalCreate,
            isFromFloatingActionButton,
            created,
            currency,
            isCurrencySet: false,
            transactionID: newTransactionID,
        });
        return;
    }

    const comment: Comment = {};
    let requestCategory: string | undefined;

    // Set up initial distance expense state
    if (
        newIouRequestType === CONST.IOU.REQUEST_TYPE.DISTANCE ||
        newIouRequestType === CONST.IOU.REQUEST_TYPE.DISTANCE_MAP ||
        newIouRequestType === CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL ||
        newIouRequestType === CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER ||
        newIouRequestType === CONST.IOU.REQUEST_TYPE.DISTANCE_GPS
    ) {
        if (!isFromGlobalCreate) {
            const isPolicyExpenseChat = isPolicyExpenseChatReportUtil(report) || isPolicyExpenseChatReportUtil(parentReport);
            const customUnitRateID = DistanceRequestUtils.getCustomUnitRateID({
                reportID,
                isPolicyExpenseChat,
                isTrackDistanceExpense,
                policy,
                lastSelectedDistanceRates,
                expenseDate: created,
            });
            comment.customUnit = {
                customUnitRateID,
                name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
            };
        } else if (hasOnlyPersonalPolicies) {
            comment.customUnit = {
                customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID,
                name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
            };
        }
        if (comment.customUnit) {
            comment.customUnit.quantity = null;
        }
        if (newIouRequestType === CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL || newIouRequestType === CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER) {
            comment.waypoints = undefined;
        } else {
            comment.waypoints = {
                waypoint0: {keyForList: 'start_waypoint'},
                waypoint1: {keyForList: 'stop_waypoint'},
            };
        }
    }

    if (newIouRequestType === CONST.IOU.REQUEST_TYPE.PER_DIEM) {
        comment.customUnit = {
            attributes: {
                dates: {
                    start: DateUtils.getStartOfToday(),
                    end: DateUtils.getStartOfToday(),
                },
            },
        };
        if (!isFromGlobalCreate) {
            const {customUnitID, category} = getCustomUnitID(report, parentReport, policy);
            comment.customUnit = {...comment.customUnit, customUnitID};
            requestCategory = category;
        }
    }

    const defaultMerchant = newIouRequestType === CONST.IOU.REQUEST_TYPE.MANUAL ? CONST.TRANSACTION.DEFAULT_MERCHANT : CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT;

    const newTransaction = {
        amount: 0,
        comment,
        created,
        currency,
        category: requestCategory,
        iouRequestType: newIouRequestType,
        reportID,
        transactionID: newTransactionID,
        isFromGlobalCreate,
        isFromFloatingActionButton,
        merchant: defaultMerchant,
        // Seed participants when provided (new manual flow) so the embedded confirmation's auto-assign useEffect
        // short-circuits and doesn't re-fire on subsequent renders/cleanups.
        ...(defaultParticipants && defaultParticipants.length > 0 ? {participants: defaultParticipants, participantsAutoAssigned: true} : {}),
    };

    // Store the transaction in Onyx and mark it as not saved so it can be cleaned up later
    // Use set() here so that there is no way that data will be leaked between objects when it gets reset
    Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${newTransactionID}`, newTransaction);
    return newTransaction;
}

function createDraftTransaction(transaction: Transaction) {
    if (!transaction) {
        return;
    }

    const newTransaction = {
        ...transaction,
    };

    Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction.transactionID}`, newTransaction);
}

function clearMoneyRequest(transactionID: string, draftTransactionIDs: string[] | undefined, skipConfirmation = false) {
    const onyxData: OnyxMultiSetInput = {...getRemoveDraftTransactionsByIDsData(draftTransactionIDs)};
    const skipConfirmationKey: `${typeof ONYXKEYS.COLLECTION.SKIP_CONFIRMATION}${string}` = `${ONYXKEYS.COLLECTION.SKIP_CONFIRMATION}${transactionID}`;
    onyxData[skipConfirmationKey] = skipConfirmation;
    Onyx.multiSet(onyxData);
}

function startMoneyRequest(
    iouType: ValueOf<typeof CONST.IOU.TYPE>,
    reportID: string,
    draftTransactionIDs: string[] | undefined,
    requestType?: IOURequestType,
    skipConfirmation = false,
    backToReport?: string,
    isFromFloatingActionButton?: boolean,
) {
    const sourceRoute = Navigation.getActiveRoute();
    // Only the split flow exposes a Distance tab from here, so prefetch the default P2P mileage rate solely for splits to avoid an unnecessary read on other flows.
    if (iouType === CONST.IOU.TYPE.SPLIT) {
        getDefaultP2PMileageRate();
    }
    startSpan(CONST.TELEMETRY.SPAN_OPEN_CREATE_EXPENSE, {
        name: '/money-request-create',
        op: CONST.TELEMETRY.SPAN_OPEN_CREATE_EXPENSE,
        attributes: {
            [CONST.TELEMETRY.ATTRIBUTE_IOU_TYPE]: iouType,
            [CONST.TELEMETRY.ATTRIBUTE_IOU_REQUEST_TYPE]: requestType ?? 'unknown',
            [CONST.TELEMETRY.ATTRIBUTE_REPORT_ID]: reportID,
            [CONST.TELEMETRY.ATTRIBUTE_ROUTE_FROM]: sourceRoute || 'unknown',
        },
    });
    clearMoneyRequest(CONST.IOU.OPTIMISTIC_TRANSACTION_ID, draftTransactionIDs, skipConfirmation);
    if (isFromFloatingActionButton) {
        Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, {isFromFloatingActionButton});
    }
    switch (requestType) {
        case CONST.IOU.REQUEST_TYPE.MANUAL:
            Navigation.navigate(ROUTES.MONEY_REQUEST_CREATE_TAB_MANUAL.getRoute(CONST.IOU.ACTION.CREATE, iouType, CONST.IOU.OPTIMISTIC_TRANSACTION_ID, reportID, backToReport));
            return;
        case CONST.IOU.REQUEST_TYPE.SCAN:
            Navigation.navigate(ROUTES.MONEY_REQUEST_CREATE_TAB_SCAN.getRoute(CONST.IOU.ACTION.CREATE, iouType, CONST.IOU.OPTIMISTIC_TRANSACTION_ID, reportID, backToReport));
            return;
        case CONST.IOU.REQUEST_TYPE.DISTANCE:
            Navigation.navigate(ROUTES.MONEY_REQUEST_CREATE_TAB_DISTANCE.getRoute(CONST.IOU.ACTION.CREATE, iouType, CONST.IOU.OPTIMISTIC_TRANSACTION_ID, reportID, backToReport));
            return;
        case CONST.IOU.REQUEST_TYPE.TIME:
            Navigation.navigate(ROUTES.MONEY_REQUEST_CREATE_TAB_TIME.getRoute(CONST.IOU.ACTION.CREATE, iouType, CONST.IOU.OPTIMISTIC_TRANSACTION_ID, reportID, backToReport));
            return;
        case CONST.IOU.REQUEST_TYPE.PER_DIEM:
            Navigation.navigate(ROUTES.MONEY_REQUEST_CREATE_TAB_PER_DIEM.getRoute(CONST.IOU.ACTION.CREATE, iouType, CONST.IOU.OPTIMISTIC_TRANSACTION_ID, reportID, backToReport));
            return;
        default:
            Navigation.navigate(ROUTES.MONEY_REQUEST_CREATE.getRoute(CONST.IOU.ACTION.CREATE, iouType, CONST.IOU.OPTIMISTIC_TRANSACTION_ID, reportID, backToReport));
    }
}

function startDistanceRequest(
    iouType: ValueOf<typeof CONST.IOU.TYPE>,
    reportID: string,
    draftTransactionIDs: string[] | undefined,
    requestType?: IOURequestType,
    skipConfirmation = false,
    backToReport?: string,
    isFromFloatingActionButton?: boolean,
) {
    getDefaultP2PMileageRate();
    clearMoneyRequest(CONST.IOU.OPTIMISTIC_TRANSACTION_ID, draftTransactionIDs, skipConfirmation);
    if (isFromFloatingActionButton) {
        Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, {isFromFloatingActionButton});
    }
    switch (requestType) {
        case CONST.IOU.REQUEST_TYPE.DISTANCE_MAP:
            Navigation.navigate(ROUTES.DISTANCE_REQUEST_CREATE_TAB_MAP.getRoute(CONST.IOU.ACTION.CREATE, iouType, CONST.IOU.OPTIMISTIC_TRANSACTION_ID, reportID, backToReport));
            return;
        case CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL:
            Navigation.navigate(ROUTES.DISTANCE_REQUEST_CREATE_TAB_MANUAL.getRoute(CONST.IOU.ACTION.CREATE, iouType, CONST.IOU.OPTIMISTIC_TRANSACTION_ID, reportID, backToReport));
            return;
        case CONST.IOU.REQUEST_TYPE.DISTANCE_GPS:
            Navigation.navigate(ROUTES.DISTANCE_REQUEST_CREATE_TAB_GPS.getRoute(CONST.IOU.ACTION.CREATE, iouType, CONST.IOU.OPTIMISTIC_TRANSACTION_ID, reportID, backToReport));
            return;
        default:
            Navigation.navigate(ROUTES.DISTANCE_REQUEST_CREATE.getRoute(CONST.IOU.ACTION.CREATE, iouType, CONST.IOU.OPTIMISTIC_TRANSACTION_ID, reportID, backToReport));
    }
}

function setMoneyRequestParticipants(transactionID: string, participants: Participant[] = []) {
    return Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
        participants,
    });
}

/**
 * Finds the participants for an IOU based on the attached report
 * @param transactionID of the transaction to set the participants of
 * @param report attached to the transaction
 */
function getMoneyRequestParticipantsFromReport(report: OnyxEntry<Report>, currentUserAccountID?: number): Participant[] {
    // If the report is iou or expense report, we should get the chat report to set participant for request money
    const chatReport = getChatReportFromMoneyRequestReport(report);
    const isSelfDMChat = !isEmptyObject(chatReport) && isSelfDM(chatReport);
    const isPolicyExpenseChat = isPolicyExpenseChatReportUtil(chatReport);
    let participants: Participant[] = [];

    if (isPolicyExpenseChat || isSelfDMChat) {
        participants = [
            {
                accountID: 0,
                reportID: chatReport?.reportID,
                isPolicyExpenseChat,
                selected: true,
                policyID: isPolicyExpenseChat ? chatReport?.policyID : undefined,
                isSelfDM: isSelfDMChat,
            },
        ];
    } else if (isInvoiceRoom(chatReport)) {
        participants = [
            {reportID: chatReport?.reportID, selected: true},
            {
                policyID: chatReport?.policyID,
                isSender: true,
                selected: false,
            },
        ];
    } else {
        const chatReportOtherParticipants = Object.keys(chatReport?.participants ?? {})
            .map(Number)
            .filter((accountID) => accountID !== currentUserAccountID);
        participants = chatReportOtherParticipants.map((accountID) => ({
            accountID,
            selected: true,
        }));
    }

    return participants;
}

/**
 * Gets the participants for a draft from the attached report. Each participant keeps their login, and a recipient created
 * offline also keeps the reportID of their 1:1 chat, like a recipient picked from the participant list does. A recipient
 * created offline has an optimistic accountID that is dropped from personal details once the request syncs. The login and
 * the chat are saved in the draft so getParticipantsOption and getSyncedParticipantAccountIDs can still find the real
 * account, even when the confirmation page only opens after the sync.
 */
function getMoneyRequestDraftParticipantsFromReport(report: OnyxEntry<Report>, currentUserAccountID?: number): Participant[] {
    const chatReport = getChatReportFromMoneyRequestReport(report);
    const isOneOnOneChatReport = isOneOnOneChat(chatReport, currentUserAccountID);
    return getMoneyRequestParticipantsFromReport(report, currentUserAccountID).map((participant) => {
        const personalDetail = getPersonalDetail(participant.accountID);
        const login = participant.login ?? personalDetail?.login;
        const reportID = participant.reportID ?? (isOneOnOneChatReport && personalDetail?.isOptimisticPersonalDetail ? chatReport?.reportID : undefined);
        return {...participant, ...(login ? {login} : {}), ...(reportID ? {reportID} : {})};
    });
}

/**
 * Maps each draft participant whose optimistic accountID was dropped from personal details, once the request that
 * created the recipient synced, to the real accountID. The login finds the real account when the server returns it with
 * a login. The server can leave the login off an existing Expensify account, so a lone recipient falls back to the other
 * participant of the 1:1 chat the draft points to, which now lists the real account. That fallback only applies when the
 * draft saved that chat as the recipient's chat, so a newly picked recipient is never swapped for the chat's recipient.
 */
function getSyncedParticipantAccountIDs(
    participants: Participant[] | undefined,
    personalDetails: OnyxEntry<PersonalDetailsList>,
    chatReport: OnyxEntry<Report>,
    currentUserAccountID: number,
): Record<number, number> {
    // Only a participant whose accountID is no longer in personal details can need a sync, so return early on the
    // confirmation page's renders while no sync is pending
    const staleParticipants = (participants ?? []).filter(
        (participant): participant is Participant & {accountID: number} => !!participant.accountID && !personalDetails?.[participant.accountID],
    );
    if (staleParticipants.length === 0) {
        return {};
    }
    const chatAccountIDs = Object.keys(chatReport?.participants ?? {}).map(Number);
    const accountIDFromChat =
        participants?.length === 1 && isOneOnOneChat(chatReport, currentUserAccountID) ? chatAccountIDs.find((accountID) => accountID !== currentUserAccountID) : undefined;
    const syncedAccountIDs: Record<number, number> = {};
    for (const participant of staleParticipants) {
        const accountIDFromLogin = participant.login ? getPersonalDetailByEmail(addSMSDomainIfPhoneNumber(participant.login))?.accountID : undefined;
        const syncedAccountID = accountIDFromLogin ?? (participant.reportID && participant.reportID === chatReport?.reportID ? accountIDFromChat : undefined);
        if (!syncedAccountID || syncedAccountID === participant.accountID || !personalDetails?.[syncedAccountID]) {
            continue;
        }
        syncedAccountIDs[participant.accountID] = syncedAccountID;
    }
    return syncedAccountIDs;
}

/**
 * Moves the draft's participants and split shares from optimistic accountIDs to the real ones found by
 * getSyncedParticipantAccountIDs, so the confirmation page shows, validates and submits against the same accountID.
 */
function setMoneyRequestParticipantsSyncedAccountIDs(transaction: OnyxEntry<Transaction>, syncedAccountIDs: Record<number, number>) {
    if (!transaction?.transactionID || isEmptyObject(syncedAccountIDs)) {
        return;
    }
    const participants = transaction.participants?.map((participant) => {
        const syncedAccountID = participant.accountID ? syncedAccountIDs[participant.accountID] : undefined;
        return syncedAccountID ? {...participant, accountID: syncedAccountID} : participant;
    });
    const splitShares: SplitShares = {};
    for (const [staleAccountID, syncedAccountID] of Object.entries(syncedAccountIDs)) {
        const splitShare = transaction.splitShares?.[Number(staleAccountID)];
        if (!splitShare) {
            continue;
        }
        splitShares[Number(staleAccountID)] = null;
        splitShares[syncedAccountID] = splitShare;
    }
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction.transactionID}`, {
        participants,
        ...(isEmptyObject(splitShares) ? {} : {splitShares}),
    });
}

/**
 * Sets the participants for an IOU based on the attached report
 * @param transactionID of the transaction to set the participants of
 * @param report attached to the transaction
 * @param participantsAutoAssigned whether participants were auto assigned
 */
function setMoneyRequestParticipantsFromReport(transactionID: string, report: OnyxEntry<Report>, currentUserAccountID?: number, participantsAutoAssigned = true) {
    const participants = getMoneyRequestDraftParticipantsFromReport(report, currentUserAccountID);
    return Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
        participants,
        participantsAutoAssigned,
    });
}

type MoveMoneyRequestDraftToSelfDMParams = {
    transaction: OnyxEntry<Transaction>;
    selfDMReport: OnyxEntry<Report>;
    currentUserAccountID: number;

    /** Workspace whose distance rates the self DM uses */
    policyForMovingExpenses: OnyxEntry<Policy>;
    lastSelectedDistanceRates: OnyxEntry<LastSelectedDistanceRates>;
    personalPolicyOutputCurrency: string | undefined;
};

/** Puts a draft expense on the current user's self DM, where it is saved without a report. */
function moveMoneyRequestDraftToSelfDM({
    transaction,
    selfDMReport,
    currentUserAccountID,
    policyForMovingExpenses,
    lastSelectedDistanceRates,
    personalPolicyOutputCurrency,
}: MoveMoneyRequestDraftToSelfDMParams) {
    if (!transaction?.transactionID) {
        return;
    }
    setMoneyRequestParticipantsFromReport(transaction.transactionID, selfDMReport, currentUserAccountID);
    setTransactionReport(transaction.transactionID, {reportID: CONST.REPORT.UNREPORTED_REPORT_ID}, true);

    if (!isDistanceRequest(transaction)) {
        return;
    }
    // The rate the expense picked up from a workspace does not exist outside it, so leaving it in place makes the Rate
    // field read "Pending..." and the amount go blank once the expense is on the self DM. Re-resolve the rate the self
    // DM itself uses, the same way starting a track distance expense does.
    const selfDMRateID = DistanceRequestUtils.getCustomUnitRateID({
        reportID: selfDMReport?.reportID,
        isPolicyExpenseChat: false,
        isTrackDistanceExpense: true,
        policy: policyForMovingExpenses,
        lastSelectedDistanceRates,
        expenseDate: transaction.created,
    });
    setCustomUnitRateID(transaction.transactionID, selfDMRateID, transaction, policyForMovingExpenses, false, policyForMovingExpenses?.outputCurrency ?? personalPolicyOutputCurrency);
}

type SetMoneyRequestDistanceRateForWorkspaceParams = {
    transaction: OnyxEntry<Transaction>;

    /** Workspace the expense is headed to */
    policy: OnyxEntry<Policy>;

    /** Workspace chat the expense is headed to */
    reportID: string | undefined;
    lastSelectedDistanceRates: OnyxEntry<LastSelectedDistanceRates>;
};

/**
 * Gives a draft distance expense a rate of the workspace it is headed to, unless its rate is already one of that
 * workspace's. A rate from elsewhere does not exist on the workspace, and the form would show a rate error for it.
 */
function setMoneyRequestDistanceRateForWorkspace({transaction, policy, reportID, lastSelectedDistanceRates}: SetMoneyRequestDistanceRateForWorkspaceParams) {
    if (!transaction?.transactionID) {
        return;
    }
    const currentRateID = transaction.comment?.customUnit?.customUnitRateID;
    if (currentRateID && DistanceRequestUtils.getMileageRates(policy)[currentRateID]) {
        return;
    }
    const workspaceRateID = DistanceRequestUtils.getCustomUnitRateID({
        reportID,
        isPolicyExpenseChat: true,
        policy,
        lastSelectedDistanceRates,
        expenseDate: transaction.created,
    });
    setCustomUnitRateID(transaction.transactionID, workspaceRateID, transaction, policy, false, policy?.outputCurrency);
}

type ResetMoneyRequestCategoryAndTagForWorkspaceParams = {
    transactionID: string;

    /** Workspace the expense is headed to */
    policy: OnyxEntry<Policy>;
    isDistanceRequest: boolean;
    isPerDiemRequest?: boolean;
};

/**
 * Drops the category and tag of a draft expense that is headed to another workspace, where they don't exist. A distance
 * or per diem expense takes that workspace's default category for its unit instead. The category's tax is cleared too.
 */
function resetMoneyRequestCategoryAndTagForWorkspace({
    transactionID,
    policy,
    isDistanceRequest: isDistance,
    isPerDiemRequest: isPerDiem = false,
}: ResetMoneyRequestCategoryAndTagForWorkspaceParams) {
    let defaultCategory = '';
    if (isDistance) {
        defaultCategory = getDistanceRateCustomUnit(policy)?.defaultCategory ?? '';
    } else if (isPerDiem) {
        defaultCategory = getPerDiemCustomUnit(policy)?.defaultCategory ?? '';
    }
    // No policy is passed, so the category's tax is cleared as well.
    setMoneyRequestCategory(transactionID, defaultCategory, undefined);
    setMoneyRequestTag(transactionID, '');
}

/** Get report policy id of IOU request */
function getIOURequestPolicyID(transaction: OnyxEntry<Transaction>, report: OnyxEntry<Report>): string | undefined {
    // Workspace sender will exist for invoices
    const workspaceSender = transaction?.participants?.find((participant) => participant.isSender);
    return workspaceSender?.policyID ?? report?.policyID;
}

function updateLastLocationPermissionPrompt() {
    Onyx.set(ONYXKEYS.NVP_LAST_LOCATION_PERMISSION_PROMPT, new Date().toISOString());
}

function setMultipleMoneyRequestParticipantsFromReport(transactionIDs: string[], reportValue: OnyxEntry<Report>, currentUserAccountID: number) {
    const participants = getMoneyRequestDraftParticipantsFromReport(reportValue, currentUserAccountID);
    const updatedTransactions: Record<`${typeof ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${string}`, NullishDeep<Transaction>> = {};
    for (const transactionID of transactionIDs) {
        updatedTransactions[`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`] = {
            participants,
            participantsAutoAssigned: true,
        };
    }
    return Onyx.mergeCollection(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT, updatedTransactions);
}

function setMoneyRequestTaxRate(transactionID: string, taxCode: string | null, isDraft = true) {
    Onyx.merge(`${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {taxCode});
}

function setMoneyRequestTaxValue(transactionID: string, taxValue: string | null, isDraft = true) {
    Onyx.merge(`${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {taxValue});
}

function setMoneyRequestTaxAmount(transactionID: string, taxAmount: number | null, isDraft = true) {
    Onyx.merge(`${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {taxAmount});
}

type TaxRateValues = {
    taxCode: string | null;
    taxAmount: number | null;
    taxValue: string | null;
};

function setMoneyRequestTaxRateValues(transactionID: string, taxRateValues: TaxRateValues, isDraft = true) {
    Onyx.merge(`${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {...taxRateValues});
}

/**
 * Sets the category for a money request transaction draft.
 * @param transactionID - The transaction ID
 * @param category - The category name
 * @param policy - The policy object, or undefined for P2P transactions where tax info should be cleared
 * @param isMovingFromTrackExpense - If the expense is moved from Track Expense
 */
function setMoneyRequestCategory(transactionID: string, category: string, policy: OnyxEntry<Policy>, isMovingFromTrackExpense?: boolean) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
        category,
    });
    if (isMovingFromTrackExpense) {
        return;
    }
    if (!policy) {
        setMoneyRequestTaxRateValues(transactionID, {
            taxCode: '',
            taxAmount: null,
            taxValue: null,
        });
    }
}

function setMoneyRequestTimeRate(transactionID: string, rate: number, isDraft: boolean) {
    Onyx.merge(`${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {comment: {units: {rate}}});
}

function setMoneyRequestTimeCount(transactionID: string, count: number, isDraft: boolean) {
    Onyx.merge(`${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {comment: {units: {count}}});
}

/**
 * Set custom unit rateID for the transaction draft, also updates quantity and distanceUnit
 * if passed transaction previously had it to make sure that transaction does not have inconsistent
 * states (for example distanceUnit not matching distance unit of the new customUnitRateID)
 */
function setCustomUnitRateID(
    transactionID: string,
    customUnitRateID: string | undefined,
    transaction: OnyxEntry<Transaction>,
    policy: OnyxEntry<Policy>,
    rateAutoUpdated: boolean,
    personalPolicyOutputCurrency: string | undefined,
) {
    const isFakeP2PRate = customUnitRateID === CONST.CUSTOM_UNITS.FAKE_P2P_ID;

    let newDistanceUnit: Unit | undefined;
    let newQuantity: number | undefined;

    if (customUnitRateID && transaction) {
        const distanceRate = isFakeP2PRate
            ? DistanceRequestUtils.getRate({
                  transaction: undefined,
                  policy: undefined,
                  useTransactionDistanceUnit: false,
                  isFakeP2PRate,
                  personalPolicyOutputCurrency,
              })
            : DistanceRequestUtils.getRateByCustomUnitRateID({
                  policy,
                  customUnitRateID,
              });

        const transactionDistanceUnit = transaction.comment?.customUnit?.distanceUnit;
        const transactionQuantity = transaction.comment?.customUnit?.quantity;

        const shouldUpdateDistanceUnit = !!transactionDistanceUnit && !!distanceRate?.unit;
        const shouldUpdateQuantity = transactionQuantity !== null && transactionQuantity !== undefined;

        if (shouldUpdateDistanceUnit) {
            newDistanceUnit = distanceRate.unit;
        }
        if (shouldUpdateQuantity && !!distanceRate?.unit) {
            const newQuantityInMeters = getDistanceInMeters(transaction, transactionDistanceUnit);

            // getDistanceInMeters returns 0 only if there was not enough input to get the correct
            // distance in meters or if the current transaction distance is 0
            // Converting the already rounded map quantity drifts by a hundredth from the route converted directly, which
            // then reads as a typed distance and gets sent, so a quantity that is the route distance is redone from the route.
            const routeDistanceMeters = isMapDistanceRequest(transaction) ? getRouteDistanceMetersMatchingQuantity(transaction) : undefined;
            if (routeDistanceMeters) {
                newQuantity = roundToTwoDecimalPlaces(DistanceRequestUtils.convertDistanceUnit(routeDistanceMeters, distanceRate.unit));
            } else if (newQuantityInMeters !== 0) {
                newQuantity = DistanceRequestUtils.convertDistanceUnit(newQuantityInMeters, distanceRate.unit);
            }
        }
    }
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
        comment: {
            customUnit: {
                customUnitRateID,
                ...(!isFakeP2PRate && {defaultP2PRate: null}),
                distanceUnit: newDistanceUnit,
                quantity: newQuantity,
                rateAutoUpdated,
            },
        },
    });
}

function setGPSTransactionDraftData(transactionID: string, gpsDraftDetails: GpsDraftDetails | undefined, distance: number, distanceUnit: Unit) {
    const waypoints = getGPSWaypoints(gpsDraftDetails);
    const routes = getGPSRoutes(gpsDraftDetails);

    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
        comment: {
            customUnit: {quantity: distance, distanceUnit},
            waypoints,
        },
        routes,
    });
}

/**
 * Revert custom unit of the draft transaction to the original transaction's value
 */
function resetDraftTransactionsCustomUnit(transaction: OnyxEntry<Transaction>) {
    if (!transaction?.transactionID) {
        return;
    }
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction?.transactionID}`, {
        comment: {
            customUnit: transaction.comment?.customUnit ?? {},
        },
    });
}

/**
 * Set custom unit ID for the transaction draft
 */
function setCustomUnitID(transactionID: string, customUnitID: string, customUnitPolicyID?: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
        comment: {customUnit: {customUnitID, ...(customUnitPolicyID !== undefined ? {customUnitPolicyID} : {})}},
    });
}

function setMoneyRequestDistance(transactionID: string, distanceAsFloat: number, isDraft: boolean, distanceUnit: Unit) {
    Onyx.merge(`${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {comment: {customUnit: {quantity: distanceAsFloat, distanceUnit}}});
}

function clearMoneyRequestDistance(transactionID: string, isDraft: boolean) {
    Onyx.merge(`${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {comment: {customUnit: {quantity: null}}});
}

function clearReusedRoute(transactionID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {isReusedRoute: null});
}

function setMoneyRequestCommuterExclusionFields({
    transactionID,
    transaction,
    policy,
    isPolicyExpenseChat,
    customUnitRateID,
    routeDistanceMeters,
    distanceUnit,
    translate,
    toLocaleDigit,
    getCurrencySymbol,
    personalPolicyOutputCurrency,
}: SetMoneyRequestCommuterExclusionFieldsParams) {
    // A self-DM or P2P expense is personal: it can use a workspace rate, but that workspace's commuter
    // exclusions don't govern it, so fall through to clear any fields a previous participant selection left.
    const fields = isPolicyExpenseChat
        ? DistanceRequestUtils.getTransactionCommuterExclusionData({
              transaction,
              policy,
              customUnit: {
                  ...transaction?.comment?.customUnit,
                  customUnitRateID,
                  routeDistanceMeters,
                  distanceUnit,
              },
              translate,
              toLocaleDigit,
              getCurrencySymbol,
              personalPolicyOutputCurrency,
          })
        : undefined;

    if (fields) {
        Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
            modifiedAmount: fields.modifiedAmount,
            modifiedMerchant: fields.modifiedMerchant,
            comment: {customUnit: fields.customUnit},
        });
        return;
    }

    const customUnit = transaction?.comment?.customUnit;
    if (!customUnit?.commuterExclusion && !customUnit?.reimbursableDistance && !customUnit?.commuterExclusionType && !customUnit?.commuterExclusionMethod) {
        return;
    }

    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
        modifiedAmount: null,
        modifiedMerchant: null,
        comment: {
            customUnit: {
                commuterExclusion: null,
                reimbursableDistance: null,
                commuterExclusionType: null,
                commuterExclusionMethod: null,
            },
        },
    });
}

/**
 * Remember the most recently selected distance rate for a policy so the rate picker
 * defaults to it on the next distance expense for that workspace.
 */
function setLastSelectedDistanceRate(policy: OnyxEntry<Policy>, customUnitRateID: string) {
    if (!policy) {
        return;
    }
    Onyx.merge(ONYXKEYS.NVP_LAST_SELECTED_DISTANCE_RATES, {
        [policy.id]: customUnitRateID,
    });
}

/**
 * Set the distance rate of a transaction.
 * Used when creating a new transaction or moving an existing one from Self DM
 */
function setMoneyRequestDistanceRate(
    currentTransaction: OnyxEntry<Transaction>,
    customUnitRateID: string,
    policy: OnyxEntry<Policy>,
    isDraft: boolean,
    transactionDraft: OnyxEntry<Transaction>,
) {
    if (!currentTransaction) {
        Log.warn('setMoneyRequestDistanceRate is called without a valid transaction, skipping setting distance rate.');
        return;
    }
    setLastSelectedDistanceRate(policy, customUnitRateID);

    const newDistanceUnit = getDistanceRateCustomUnit(policy)?.attributes?.unit;
    const transactionID = currentTransaction?.transactionID;
    const transaction = isDraft ? transactionDraft : currentTransaction;

    let newDistance;
    if (newDistanceUnit && newDistanceUnit !== transaction?.comment?.customUnit?.distanceUnit && !isOdometerDistanceRequestTransactionUtils(transaction)) {
        newDistance = DistanceRequestUtils.convertDistanceUnit(getDistanceInMeters(transaction, transaction?.comment?.customUnit?.distanceUnit), newDistanceUnit);
    }

    Onyx.merge(`${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
        comment: {
            customUnit: {
                customUnitRateID,
                ...(!!policy && {defaultP2PRate: null}),
                ...(newDistanceUnit && {distanceUnit: newDistanceUnit}),
                ...(newDistance && {quantity: newDistance}),
                rateAutoUpdated: false,
            },
        },
    });
}

function setMoneyRequestReceiptState(transactionID: string, isDraft: boolean, shouldStopSmartscan = false) {
    if (!isDraft || !shouldStopSmartscan) {
        return;
    }
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
        receipt: {state: CONST.IOU.RECEIPT_STATE.OPEN},
    });
}

function setMoneyRequestAmount(transactionID: string, amount: number, currency: string, shouldShowOriginalAmount = false, shouldStopSmartscan = false) {
    // Mark that the user has explicitly set the amount. This is used by the new manual expense flow to distinguish
    // a default amount of 0 (field empty) from a user-entered 0 (valid $0 expense).
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
        amount,
        currency,
        shouldShowOriginalAmount,
        isAmountSet: true,
    });
    setMoneyRequestReceiptState(transactionID, true, shouldStopSmartscan);
}

/**
 * Clears the amount field back to an empty/unset state in the new manual expense flow.
 * Called when the user deletes all characters from the amount input so that the field
 * shows as empty and submission is blocked until a value is entered again.
 */
function clearMoneyRequestAmount(transactionID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
        amount: 0,
        isAmountSet: false,
    });
}

function clearMoneyRequestMerchant(transactionID: string, isDraft = true) {
    Onyx.merge(`${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {merchant: '', isMerchantSet: false});
}

function setMoneyRequestCreated(transactionID: string, created: string, isDraft: boolean, shouldStopSmartscan = false) {
    // Mark that the user has explicitly picked the date. A draft is seeded with today's date, so this is the only way
    // the Scan flow can tell a user-picked date apart from the default one.
    Onyx.merge(`${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {created, isCreatedSet: !!created});
    setMoneyRequestReceiptState(transactionID, isDraft, shouldStopSmartscan);
}

/**
 * Returns the date to the state it starts the Scan confirmation in: the field renders empty again (SmartScan is back
 * to being the one that fills it), while the seeded `created` stays on the transaction as the fallback date, so a
 * cleared field can never submit an expense with no date at all.
 */
function clearMoneyRequestCreated(transactionID: string, isDraft: boolean) {
    Onyx.merge(`${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {isCreatedSet: false});
}

function setMoneyRequestDateAttribute(transactionID: string, start: string, end: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
        comment: {customUnit: {attributes: {dates: {start, end}}}},
    });
}

function setMoneyRequestCurrency(transactionID: string, currency: string, isEditing = false, isCurrencySet = false) {
    const fieldToUpdate = isEditing ? 'modifiedCurrency' : 'currency';
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
        [fieldToUpdate]: currency,
        ...(isCurrencySet && {isCurrencySet: true}),
    });
}

function setMoneyRequestDescription(transactionID: string, comment: string, isDraft: boolean, shouldStopSmartscan = false) {
    // Trim only when persisting to the real transaction (not a draft) to avoid
    // stripping trailing spaces/newlines while the user is still typing.
    Onyx.merge(`${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {comment: {comment: isDraft ? comment : comment.trim()}});
    setMoneyRequestReceiptState(transactionID, isDraft, shouldStopSmartscan);
}

function setMoneyRequestMerchant(transactionID: string, merchant: string, isDraft: boolean, shouldStopSmartscan = false) {
    Onyx.merge(`${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {merchant, isMerchantSet: true});
    setMoneyRequestReceiptState(transactionID, isDraft, shouldStopSmartscan);
}

function setMoneyRequestAttendees(transactionID: string, attendees: Attendee[], isDraft: boolean) {
    Onyx.merge(`${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {comment: {attendees}});
}

function setMoneyRequestVendor(transactionID: string, vendorID: string, vendorName: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
        comment: {
            vendor: vendorID
                ? {
                      externalID: vendorID,
                      name: vendorName,
                      wasManuallySet: true,
                  }
                : null,
        },
    });
}

function setMoneyRequestAccountant(transactionID: string, accountant: Accountant, isDraft: boolean) {
    Onyx.merge(`${isDraft ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {accountant});
}

function setMoneyRequestPendingFields(transactionID: string, pendingFields: Transaction['pendingFields']) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
        pendingFields,
    });
}

function setMoneyRequestTag(transactionID: string, tag: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
        tag,
    });
}

function setMoneyRequestBillable(transactionID: string, billable: boolean) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
        billable,
    });
}

function setMoneyRequestReimbursable(transactionID: string, reimbursable: boolean) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
        reimbursable,
    });
}

/**
 * Marks the draft as changed by the user, for fields that have no flag of their own (category, tag, tax, billable, ...).
 * Call it only when the user picks a value. Code that fills in defaults writes the same fields and must not call it,
 * or closing a draft the user didn't touch would ask to discard changes.
 */
function setDraftHasUserEdits(transactionID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
        hasUserEdits: true,
    });
}

function clearMoneyRequestRateAutoUpdated(transactionID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
        comment: {
            customUnit: {
                rateAutoUpdated: false,
            },
        },
    });
}

/**
 * Recalculates the distance rate when the expense date changes during expense creation.
 * Sets rateAutoUpdated when the selected rate changes so the confirmation page can show the educational tooltip.
 */
function updateDistanceRateOnExpenseDateChange({
    transactionID,
    transaction,
    newCreated,
    reportID,
    isPolicyExpenseChat,
    isTrackExpense,
    policy,
    policyForTrackExpense,
    lastSelectedDistanceRates,
    isDraft,
    personalPolicyOutputCurrency,
    getCurrencyDecimals,
    rules,
}: {
    transactionID: string;
    transaction: OnyxEntry<Transaction>;
    newCreated: string;
    reportID: string;
    isPolicyExpenseChat: boolean;
    isTrackExpense: boolean;
    policy: OnyxEntry<Policy>;
    policyForTrackExpense: OnyxEntry<Policy>;
    lastSelectedDistanceRates: OnyxEntry<LastSelectedDistanceRates>;
    isDraft: boolean;
    personalPolicyOutputCurrency: string | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    rules: OnyxCollection<Rule>;
}) {
    if (!isDistanceRequest(transaction) || !(isPolicyExpenseChat || isTrackExpense)) {
        return;
    }

    const effectivePolicy = isTrackExpense ? policyForTrackExpense : policy;
    const rateID = DistanceRequestUtils.getCustomUnitRateID({
        reportID,
        isPolicyExpenseChat,
        policy: effectivePolicy,
        lastSelectedDistanceRates,
        isTrackDistanceExpense: isTrackExpense,
        expenseDate: newCreated,
    });
    const currentRateID = transaction?.comment?.customUnit?.customUnitRateID;
    const rateChanged = rateID !== currentRateID;
    setCustomUnitRateID(transactionID, rateID, transaction, effectivePolicy, rateChanged, personalPolicyOutputCurrency);

    if (rateChanged && rateID && isTaxTrackingEnabled(isPolicyExpenseChat || isTrackExpense || isExpenseUnreported(transaction), effectivePolicy, isDistanceRequest(transaction))) {
        const mileageRates = DistanceRequestUtils.getMileageRates(effectivePolicy);
        const distanceUnit = mileageRates[rateID] ? DistanceRequestUtils.getDistanceUnit(transaction, mileageRates[rateID]) : transaction?.comment?.customUnit?.distanceUnit;
        const {taxAmount, taxCode, taxValue} = getDistanceRateTaxUpdates(effectivePolicy, transaction, rateID, rules, getCurrencyDecimals, distanceUnit);
        setMoneyRequestTaxRate(transactionID, taxCode || null, isDraft);
        setMoneyRequestTaxAmount(transactionID, taxAmount, isDraft);
        setMoneyRequestTaxValue(transactionID, taxValue ?? null, isDraft);
    }
}

/**
 * Copies the SmartScan results of a tracked expense into the draft created when it is moved (e.g. "Submit it to
 * someone"). That draft is a one-off copy taken while the receipt was still scanning, so without this the confirmation
 * page keeps showing "Scanning…" and would submit the pre-scan values. Values the user already entered on the draft are kept.
 */
function copyScanResultsToMovedExpenseDraft(draftTransaction: OnyxEntry<Transaction>, sourceTransaction: OnyxEntry<Transaction>) {
    const transactionID = draftTransaction?.transactionID;
    if (!transactionID || !sourceTransaction) {
        return;
    }

    const {created, amount, currency, merchant} = getTransactionDetails(sourceTransaction) ?? {};
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
        ...(!draftTransaction.amount ? {amount, currency} : {}),
        ...(!draftTransaction.isMerchantSet ? {merchant, isMerchantSet: !isInvalidMerchantValue(merchant)} : {}),
        ...(!draftTransaction.isCreatedSet ? {created} : {}),
        receipt: {state: sourceTransaction.receipt?.state},
    });
}

function setMoneyRequestReportID(transactionID: string, reportID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
        reportID,
    });
}

export {
    createTransaction,
    getMoneyRequestParticipantOptions,
    initMoneyRequest,
    createDraftTransaction,
    clearMoneyRequest,
    startMoneyRequest,
    startDistanceRequest,
    setMoneyRequestParticipants,
    getMoneyRequestDraftParticipantsFromReport,
    getSyncedParticipantAccountIDs,
    setMoneyRequestParticipantsSyncedAccountIDs,
    getMoneyRequestParticipantsFromReport,
    setMoneyRequestParticipantsFromReport,
    moveMoneyRequestDraftToSelfDM,
    setMoneyRequestDistanceRateForWorkspace,
    resetMoneyRequestCategoryAndTagForWorkspace,
    getIOURequestPolicyID,
    updateLastLocationPermissionPrompt,
    setMultipleMoneyRequestParticipantsFromReport,
    setMoneyRequestTaxRate,
    setMoneyRequestTaxValue,
    setMoneyRequestTaxAmount,
    setMoneyRequestTaxRateValues,
    setMoneyRequestCategory,
    setMoneyRequestTimeRate,
    setMoneyRequestTimeCount,
    setCustomUnitRateID,
    updateDistanceRateOnExpenseDateChange,
    clearMoneyRequestRateAutoUpdated,
    setGPSTransactionDraftData,
    resetDraftTransactionsCustomUnit,
    setCustomUnitID,
    setMoneyRequestDistance,
    clearMoneyRequestDistance,
    clearReusedRoute,
    setMoneyRequestCommuterExclusionFields,
    setMoneyRequestDistanceRate,
    setMoneyRequestAmount,
    clearMoneyRequestAmount,
    clearMoneyRequestCreated,
    clearMoneyRequestMerchant,
    setMoneyRequestCreated,
    setMoneyRequestDateAttribute,
    setMoneyRequestCurrency,
    setMoneyRequestDescription,
    setMoneyRequestMerchant,
    setMoneyRequestAttendees,
    setMoneyRequestVendor,
    setMoneyRequestAccountant,
    setMoneyRequestPendingFields,
    setMoneyRequestTag,
    setMoneyRequestBillable,
    setMoneyRequestReimbursable,
    setDraftHasUserEdits,
    setMoneyRequestReportID,
    setLastSelectedDistanceRate,
    copyScanResultsToMovedExpenseDraft,
};
