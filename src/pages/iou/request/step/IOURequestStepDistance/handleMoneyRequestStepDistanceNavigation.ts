import type {LocaleContextProps} from '@components/LocaleContextProvider';
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import {setCustomUnitRateID, setMoneyRequestDistance, setMoneyRequestMerchant, setMoneyRequestParticipantsFromReport, setMoneyRequestPendingFields} from '@libs/actions/IOU/MoneyRequest';
import {commitDistanceRequest, planDistanceRequest, resetSplitShares} from '@libs/actions/IOU/Split';
import {trackExpense} from '@libs/actions/IOU/TrackExpense';
import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import {
    calculateDefaultReimbursable,
    getExistingTransactionID,
    isLookingAroundSearchRoutingActive,
    isSelfDMSoleDestination,
    navigateToConfirmationPage,
    navigateToParticipantPage,
} from '@libs/IOUUtils';
import {toLocaleDigit} from '@libs/LocaleDigitUtils';
import cleanupAfterSkipConfirmSubmit from '@libs/Navigation/helpers/cleanupAfterSkipConfirmSubmit';
import type {FlowNavigation} from '@libs/Navigation/helpers/closeFlowOnReturn';
import {submitWithDismissFirst} from '@libs/Navigation/helpers/submitWithDismissFirst';
import Navigation from '@libs/Navigation/Navigation';
import {roundToTwoDecimalPlaces} from '@libs/NumberUtils';
import {resolveCurrentTaxCode} from '@libs/PolicyUtils';
import {getPolicyExpenseChat, isSelfDM} from '@libs/ReportUtils';
import type {OptionData} from '@libs/ReportUtils';
import shouldUseDefaultExpensePolicy from '@libs/shouldUseDefaultExpensePolicy';
import {cancelSpan} from '@libs/telemetry/activeSpans';
import {getDefaultTaxCode, getDistanceRequestType, getIsFromGlobalCreate, getSelectedRouteDistance, getValidWaypoints, hasAppliedCommuterExclusion} from '@libs/TransactionUtils';

import {setTransactionReport} from '@userActions/Transaction';

import type {IOUAction, IOUType} from '@src/CONST';
import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {TranslationParameters, TranslationPaths} from '@src/languages/types';
import type {Route} from '@src/ROUTES';
import ROUTES from '@src/ROUTES';
import type {
    BillingGraceEndPeriod,
    IntroSelected,
    LastSelectedDistanceRates,
    OdometerDraft,
    ParticipantsPolicyTags,
    PersonalDetailsList,
    Policy,
    PolicyTagLists,
    QuickAction,
    RecentWaypoint,
    Report,
    ReportActions,
    Rule,
    Transaction,
    TransactionViolation,
    ReusableDistanceRoute,
} from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/IOU';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type {Unit} from '@src/types/onyx/Policy';
import type {WaypointCollection} from '@src/types/onyx/Transaction';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

type MoneyRequestStepDistanceNavigationParams = {
    iouType: IOUType;
    policy: OnyxEntry<Policy>;
    report: OnyxEntry<Report>;
    reportID: string;
    transactionID: string;
    policyForMovingExpenses?: OnyxEntry<Policy>;
    transaction?: Transaction;
    personalDetails: OnyxEntry<PersonalDetailsList>;
    waypoints?: WaypointCollection;
    manualDistance?: number;
    currentUserLogin?: string;
    currentUserAccountID: number;
    currentUserPersonalDetails: CurrentUserPersonalDetails;
    currentUserLocalCurrency: string | undefined;
    backTo?: Route;
    backToReport?: string;
    shouldSkipConfirmation: boolean;
    defaultExpensePolicy?: OnyxEntry<Policy> | null;
    isArchivedExpenseReport: boolean;
    isAutoReporting: boolean;
    isASAPSubmitBetaEnabled: boolean;
    transactionViolations?: OnyxCollection<TransactionViolation[]>;
    lastSelectedDistanceRates?: OnyxEntry<LastSelectedDistanceRates>;
    setDistanceRequestData?: (participants: Participant[]) => void;
    translate: <TPath extends TranslationPaths>(path: TPath, ...parameters: TranslationParameters<TPath>) => string;
    quickAction: OnyxEntry<QuickAction>;
    policyRecentlyUsedCurrencies?: string[];
    introSelected?: IntroSelected;
    /** Whether the app is offline. Offline suppresses the LOOKING_AROUND self-DM -> Search routing. */
    isOffline?: boolean;
    draftTransactionIDs: string[] | undefined;
    selfDMReport: OnyxEntry<Report>;
    gpsCoordinates?: string;
    gpsDistance?: number;
    gpsModifiedDistance?: number;
    odometerStart?: number;
    odometerEnd?: number;
    /** Unit the readings were entered in, which can differ from the current rate's unit. */
    odometerUnit?: Unit;
    odometerDistance?: number;
    previousOdometerDraft?: OnyxEntry<OdometerDraft>;
    recentWaypoints: OnyxEntry<RecentWaypoint[]>;
    unit?: Unit;
    personalOutputCurrency?: string;
    isSelfTourViewed: boolean;
    amountOwed: OnyxEntry<number>;
    userBillingGracePeriodEnds: OnyxCollection<BillingGraceEndPeriod>;
    ownerBillingGracePeriodEnd?: OnyxEntry<number>;
    conciergeChat: OnyxEntry<Report>;
    optimisticTransactionID: string;
    optimisticChatReportID: string | undefined;
    isDraftChatReport: boolean;
    action: IOUAction;
    isTrackIntentUser: boolean | undefined;
    delegateAccountID: number | undefined;
    policyTagList: PolicyTagLists;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    participants: Array<Participant | OptionData>;
    participantsPolicyTags: ParticipantsPolicyTags;
    rules: OnyxCollection<Rule>;
    personalDetailsByLogins: PersonalDetailsByLogin;
    isVendorMatchingBetaEnabled: boolean | undefined;

    /** Current "Reuse route" list value, so the just used route can be saved locally */
    reusableDistanceRoutes?: ReusableDistanceRoute[];

    /** Report preview actions of the chat report of `report`, where a skipped confirmation adds the expense */
    chatReportPreviewActions: OnyxEntry<ReportActions>;

    /** The draft transaction at CONST.IOU.OPTIMISTIC_TRANSACTION_ID, merged into the optimistic split transaction of a split distance request and used to build a tracked expense when no transaction is given */
    existingTransactionDraft: OnyxEntry<Transaction>;

    /** Draft of the chat's workspace, used when a split distance expense creates an expense report for a workspace that isn't saved yet. */
    policyDraft: OnyxEntry<Policy>;

    /** Passed on to `submitWithDismissFirst` by a page that creates the expense after the press, behind the button's spinner */
    flowNavigation?: FlowNavigation;
};

/** Amount + merchant for a manual-distance submit; pending placeholders otherwise (waypoint/GPS distance is computed server-side). */
function buildDistanceAmountAndMerchant({
    isManualDistance,
    distance,
    unit,
    transaction,
    policy,
    translate,
    personalPolicyOutputCurrency,
    getCurrencySymbol,
}: {
    isManualDistance: boolean;
    distance: number | undefined;
    unit: Unit | undefined;
    transaction: Transaction | undefined;
    policy: OnyxEntry<Policy>;
    translate: <TPath extends TranslationPaths>(path: TPath, ...parameters: TranslationParameters<TPath>) => string;
    personalPolicyOutputCurrency: string | undefined;
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
}): {amount: number; merchant: string} {
    if (!isManualDistance || distance === undefined || !unit) {
        return {amount: 0, merchant: translate('iou.fieldPending')};
    }
    const distanceInMeters = DistanceRequestUtils.convertToDistanceInMeters(distance, unit);
    const mileageRate = DistanceRequestUtils.getRate({transaction, policy, personalPolicyOutputCurrency});
    const amount = DistanceRequestUtils.getDistanceRequestAmount(distanceInMeters, unit, mileageRate?.rate ?? 0);
    const merchant = DistanceRequestUtils.getDistanceMerchant(
        true,
        distanceInMeters,
        unit,
        mileageRate?.rate ?? 0,
        mileageRate?.currency ?? transaction?.currency ?? CONST.CURRENCY.USD,
        translate,
        (digit) => toLocaleDigit(IntlStore.getCurrentLocale(), digit),
        getCurrencySymbol,
        true,
    );
    return {amount, merchant};
}

/**
 * View-layer orchestrator for the distance step (manual / odometer / GPS):
 * routes to confirmation or composes the write + cleanup inside submitWithDismissFirst.
 */
function handleMoneyRequestStepDistanceNavigation({
    iouType,
    report,
    policy,
    transaction,
    reportID,
    transactionID,
    personalDetails,
    waypoints,
    manualDistance,
    currentUserLogin,
    currentUserAccountID,
    currentUserPersonalDetails,
    currentUserLocalCurrency,
    backTo,
    backToReport,
    shouldSkipConfirmation,
    defaultExpensePolicy,
    isArchivedExpenseReport,
    isAutoReporting,
    isASAPSubmitBetaEnabled,
    transactionViolations,
    lastSelectedDistanceRates,
    setDistanceRequestData,
    translate,
    quickAction,
    policyRecentlyUsedCurrencies,
    introSelected,
    draftTransactionIDs = [],
    selfDMReport,
    gpsCoordinates,
    gpsDistance,
    gpsModifiedDistance,
    policyForMovingExpenses,
    odometerStart,
    odometerEnd,
    odometerUnit,
    odometerDistance,
    previousOdometerDraft,
    recentWaypoints,
    unit,
    personalOutputCurrency,
    isSelfTourViewed,
    amountOwed,
    userBillingGracePeriodEnds,
    ownerBillingGracePeriodEnd,
    conciergeChat,
    optimisticTransactionID,
    optimisticChatReportID,
    isDraftChatReport,
    action,
    isTrackIntentUser,
    delegateAccountID,
    policyTagList,
    formatPhoneNumber,
    getCurrencySymbol,
    getCurrencyDecimals,
    participants,
    participantsPolicyTags,
    isOffline = false,
    rules,
    personalDetailsByLogins,
    isVendorMatchingBetaEnabled,
    reusableDistanceRoutes,
    chatReportPreviewActions,
    existingTransactionDraft,
    policyDraft,
    flowNavigation,
}: MoneyRequestStepDistanceNavigationParams): void {
    const isManualDistance = manualDistance !== undefined;
    const isOdometerDistance = odometerDistance !== undefined;
    const isGPSDistance = gpsDistance !== undefined && gpsCoordinates !== undefined;
    const distanceRequestType = getDistanceRequestType(transaction);
    // Derived here (rather than read from Onyx) from the onboarding choice the calling component/hook already passes in.
    const isLookingAroundUser = isLookingAroundSearchRoutingActive(introSelected?.choice === CONST.ONBOARDING_CHOICES.LOOKING_AROUND, isOffline);
    // Whether this expense's sole destination is the current user's self-DM. Scopes the LOOKING_AROUND
    // "route to Spend > Expenses" behaviour to the self-DM case (matches the confirmation step).
    const isSelfDMDestination = isSelfDMSoleDestination(participants, iouType, currentUserAccountID);
    const selectedRouteDistance = getSelectedRouteDistance(transaction);

    if (transaction?.splitShares && !isManualDistance && !isOdometerDistance) {
        resetSplitShares(transaction, undefined, undefined, currentUserAccountID, getCurrencyDecimals);
    }
    if (backTo) {
        Navigation.goBack(backTo);
        return;
    }

    const distance = manualDistance ?? gpsDistance ?? odometerDistance;
    const transactionIsFromGlobalCreate = getIsFromGlobalCreate(transaction);
    const transactionLinkedTrackedExpenseReportAction = transaction?.linkedTrackedExpenseReportAction;

    // The start screen still has the original route after returning from confirmation. Use the draft's
    // workspace instead, but let the first Next initialize its rate even when participants were prefilled.
    const selectedWorkspace = transaction?.participants?.find((participant) => participant.isPolicyExpenseChat && participant.reportID === transaction.reportID);
    if (isOdometerDistance && transactionIsFromGlobalCreate && !shouldSkipConfirmation && selectedWorkspace?.reportID && transaction?.comment?.customUnit?.customUnitRateID) {
        navigateToConfirmationPage(CONST.IOU.TYPE.SUBMIT, transactionID, selectedWorkspace.reportID, backToReport);
        return;
    }

    // If a reportID exists in the report object, it's because either:
    // - The user started this flow from using the + button in the composer inside a report.
    // - The user started this flow from using the global create menu by selecting the Track expense option.
    // In this case, the participants can be automatically assigned from the report and the user can skip the participants step and go straight
    // to the confirm step.
    // If the user started this flow using the Create expense option (combined submit/track flow), they should be redirected to the participants page.
    if (report?.reportID && !isArchivedExpenseReport && iouType !== CONST.IOU.TYPE.CREATE) {
        setDistanceRequestData?.(participants);
        if (shouldSkipConfirmation) {
            cancelSpan(CONST.TELEMETRY.SPAN_SCAN_PROCESS_AND_NAVIGATE);
            cancelSpan(CONST.TELEMETRY.SPAN_CONFIRMATION_MOUNT);
            cancelSpan(CONST.TELEMETRY.SPAN_SHUTTER_TO_CONFIRMATION);
            cancelSpan(CONST.TELEMETRY.SPAN_ODOMETER_TO_CONFIRMATION);
            cancelSpan(CONST.TELEMETRY.SPAN_CONFIRMATION_LIST_READY);
            cancelSpan(CONST.TELEMETRY.SPAN_CONFIRMATION_RECEIPT_LOAD);
            setMoneyRequestPendingFields(transactionID, {waypoints: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD});
            const isCreatingTrackExpense = iouType === CONST.IOU.TYPE.TRACK;
            const participant = participants.at(0);
            const isPolicyExpenseChat = !!participant?.isPolicyExpenseChat;
            const defaultReimbursable = calculateDefaultReimbursable({
                iouType,
                policy,
                policyForMovingExpenses,
                participant,
                transactionReportID: transaction?.reportID,
            });

            const validWaypoints = !isManualDistance && !isOdometerDistance ? getValidWaypoints(waypoints, true, isGPSDistance) : undefined;

            const {amount, merchant} = buildDistanceAmountAndMerchant({
                isManualDistance,
                distance,
                unit,
                transaction,
                policy,
                translate,
                personalPolicyOutputCurrency: personalOutputCurrency,
                getCurrencySymbol,
            });
            setMoneyRequestMerchant(transactionID, merchant, false);
            const distanceDefaultTaxCode = getDefaultTaxCode(policy, transaction);
            const distanceTaxCode = resolveCurrentTaxCode(policy, (transaction?.taxCode ? transaction.taxCode : distanceDefaultTaxCode) ?? '');
            const distanceTaxAmount = transaction?.taxAmount ?? 0;
            const shouldIncludeCommuterExclusionOverrides = hasAppliedCommuterExclusion(transaction);

            if (isCreatingTrackExpense && participant) {
                submitWithDismissFirst({
                    isFromGlobalCreate: transactionIsFromGlobalCreate,
                    isLookingAroundUser,
                    isSelfDMDestination,
                    flowNavigation,
                    executeWrite: (overrides) => {
                        trackExpense({
                            report,
                            isDraftPolicy: false,
                            isDraftChatReport,
                            existingTransaction: transaction,
                            existingTransactionDraft,
                            participantParams: {
                                payeeEmail: currentUserLogin,
                                payeeAccountID: currentUserAccountID,
                                participant,
                            },
                            policyParams: {
                                policy: policyForMovingExpenses,
                            },
                            transactionParams: {
                                amount,
                                distance,
                                modifiedDistance: gpsModifiedDistance,
                                currency: transaction?.currency ?? 'USD',
                                created: transaction?.created ?? '',
                                merchant,
                                receipt: {},
                                billable: false,
                                reimbursable: defaultReimbursable,
                                validWaypoints,
                                customUnitRateID: DistanceRequestUtils.getCustomUnitRateID({
                                    reportID: report.reportID,
                                    isTrackDistanceExpense: true,
                                    policy: policyForMovingExpenses,
                                    isPolicyExpenseChat: false,
                                    expenseDate: transaction?.created,
                                }),
                                attendees: transaction?.comment?.attendees,
                                gpsCoordinates,
                                distanceRequestType,
                                selectedRouteDistance,
                                odometerStart,
                                odometerEnd,
                                odometerUnit,
                                taxCode: distanceTaxCode,
                                taxAmount: distanceTaxAmount,
                                isFromGlobalCreate: getIsFromGlobalCreate(transaction),
                            },
                            isASAPSubmitBetaEnabled,
                            currentUser: {accountID: currentUserAccountID, email: currentUserLogin ?? ''},
                            currentUserPersonalDetails,
                            introSelected,
                            conciergeChat,
                            quickAction,
                            draftTransactionIDs,
                            recentWaypoints,
                            isSelfTourViewed,
                            previousOdometerDraft,
                            optimisticTransactionID,
                            optimisticChatReportID,
                            currentUserLocalCurrency,
                            delegateAccountID,
                            reportActionsList: undefined,
                            getCurrencyDecimals,
                            rules,
                            personalDetailsByLogins,
                            reusableDistanceRoutes,
                        });
                        cleanupAfterSkipConfirmSubmit(overrides.shouldHandleNavigation, {
                            report,
                            action,
                            draftTransactionIDs,
                            transactionID: getExistingTransactionID(transactionLinkedTrackedExpenseReportAction) ?? optimisticTransactionID,
                            isFromGlobalCreate: transactionIsFromGlobalCreate,
                            backToReport,
                            optimisticChatReportID,
                            linkedTrackedExpenseReportAction: transactionLinkedTrackedExpenseReportAction,
                            isLookingAroundUser,
                            isSelfDMDestination,
                        });
                    },
                    destinationReportID: report?.reportID ?? selfDMReport?.reportID,
                    telemetryContext: {
                        scenario: CONST.TELEMETRY.SUBMIT_EXPENSE_SCENARIO.TRACK_EXPENSE,
                        iouType,
                        requestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                        isFromGlobalCreate: !report?.reportID,
                        hasReceipt: false,
                    },
                });
                return;
            }

            const distanceDestinationReportID = report?.reportID;

            submitWithDismissFirst({
                isFromGlobalCreate: transactionIsFromGlobalCreate,
                isLookingAroundUser,
                isSelfDMDestination,
                flowNavigation,
                executeWrite: (overrides) => {
                    const distanceRequestPlan = planDistanceRequest({
                        isVendorMatchingBetaEnabled,
                        report,
                        participants,
                        currentUserLogin: currentUserLogin ?? '',
                        currentUserAccountID,
                        currentUserPersonalDetails,
                        iouType,
                        existingTransaction: transaction,
                        transactionParams: {
                            amount,
                            ...(shouldIncludeCommuterExclusionOverrides && typeof transaction?.modifiedAmount === 'number' && {modifiedAmount: transaction.modifiedAmount}),
                            ...(shouldIncludeCommuterExclusionOverrides && transaction?.modifiedMerchant && {modifiedMerchant: transaction.modifiedMerchant}),
                            distance,
                            modifiedDistance: gpsModifiedDistance,
                            comment: '',
                            created: transaction?.created ?? '',
                            currency: transaction?.currency ?? 'USD',
                            merchant,
                            billable: !!policy?.defaultBillable,
                            reimbursable: defaultReimbursable,
                            validWaypoints,
                            customUnitRateID: DistanceRequestUtils.getCustomUnitRateID({
                                reportID: report.reportID,
                                isPolicyExpenseChat,
                                policy,
                                lastSelectedDistanceRates,
                                expenseDate: transaction?.created,
                            }),
                            splitShares: transaction?.splitShares,
                            attendees: transaction?.comment?.attendees,
                            gpsCoordinates,
                            distanceRequestType,
                            selectedRouteDistance,
                            odometerStart,
                            odometerEnd,
                            odometerUnit,
                            taxCode: distanceTaxCode,
                            taxAmount: distanceTaxAmount,
                        },
                        isASAPSubmitBetaEnabled,
                        transactionViolations,
                        quickAction,
                        policyRecentlyUsedCurrencies: policyRecentlyUsedCurrencies ?? [],
                        personalDetails,
                        recentWaypoints,
                        previousOdometerDraft,
                        policyParams: {
                            policyTagList,
                        },
                        isTrackIntentUser,
                        delegateAccountID,
                        formatPhoneNumber,
                        getCurrencyDecimals,
                        participantsPolicyTags,
                        rules,
                        personalDetailsByLogins,
                        reusableDistanceRoutes,
                        parentChatReportPreviewActions: chatReportPreviewActions,
                        // The participants are built from the chat of `report`, so getMoneyRequestInformation always adds the expense to that chat
                        participantChatReportPreviewActions: undefined,
                        existingTransactionDraft,
                        policyDraft,
                    });
                    commitDistanceRequest(distanceRequestPlan);
                    cleanupAfterSkipConfirmSubmit(overrides.shouldHandleNavigation, {
                        report,
                        action,
                        draftTransactionIDs,
                        transactionID: distanceRequestPlan.transactionID,
                        isFromGlobalCreate: transactionIsFromGlobalCreate,
                        backToReport,
                        optimisticChatReportID,
                        linkedTrackedExpenseReportAction: transactionLinkedTrackedExpenseReportAction,
                        isLookingAroundUser,
                        isSelfDMDestination,
                    });
                },
                destinationReportID: distanceDestinationReportID,
                telemetryContext: {
                    scenario: CONST.TELEMETRY.SUBMIT_EXPENSE_SCENARIO.DISTANCE,
                    iouType,
                    requestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                    isFromGlobalCreate: !report?.reportID,
                    hasReceipt: false,
                },
            });
            return;
        }
        setMoneyRequestParticipantsFromReport(transactionID, report, currentUserAccountID).then(() => {
            navigateToConfirmationPage(iouType, transactionID, reportID, backToReport, false, undefined, isManualDistance);
        });
        return;
    }

    // If there was no reportID, then that means the user started this flow from the global menu
    // and an optimistic reportID was generated. In that case, the next step is to select the participants for this expense.
    if (defaultExpensePolicy && shouldUseDefaultExpensePolicy(iouType, defaultExpensePolicy, amountOwed, userBillingGracePeriodEnds, ownerBillingGracePeriodEnd, currentUserAccountID)) {
        const shouldAutoReport = !!defaultExpensePolicy?.autoReporting || isAutoReporting;
        const targetReport = shouldAutoReport ? getPolicyExpenseChat(currentUserAccountID, defaultExpensePolicy?.id) : selfDMReport;
        const isSelfDMReport = isSelfDM(targetReport);
        const transactionReportID = isSelfDMReport ? CONST.REPORT.UNREPORTED_REPORT_ID : targetReport?.reportID;
        const iouTypeTrackOrSubmit = transactionReportID === CONST.REPORT.UNREPORTED_REPORT_ID ? CONST.IOU.TYPE.TRACK : CONST.IOU.TYPE.SUBMIT;

        const rateID = DistanceRequestUtils.getCustomUnitRateID({
            reportID: transactionReportID,
            isPolicyExpenseChat: !isSelfDMReport,
            policy: isSelfDMReport ? policyForMovingExpenses : defaultExpensePolicy,
            lastSelectedDistanceRates,
            isTrackDistanceExpense: isSelfDMReport,
            expenseDate: transaction?.created,
        });

        setTransactionReport(transactionID, {reportID: transactionReportID}, true);
        // Do not pass transaction and policy so it only updates customUnitRateID without changing distance and distance unit
        // as it is set for Manual requests before this function is called and transaction may have
        // obsolete customUnit values. personalPolicyOutputCurrency is intentionally omitted for the same reason:
        // without a transaction, setCustomUnitRateID never resolves a rate, so the currency is never read.
        setCustomUnitRateID(transactionID, rateID, undefined, undefined, false, undefined);

        // Returning from confirmation can leave a different workspace's unit on the draft. Convert the latest
        // input to the automatically selected recipient's rate, rather than reading the potentially stale transaction prop.
        if (distance !== undefined && unit) {
            const ratePolicy = isSelfDMReport ? policyForMovingExpenses : defaultExpensePolicy;
            const targetRate = ratePolicy ? DistanceRequestUtils.getRateByCustomUnitRateID({customUnitRateID: rateID, policy: ratePolicy}) : undefined;
            const currency = targetRate?.currency ?? personalOutputCurrency ?? CONST.CURRENCY.USD;
            const distanceUnit = targetRate?.unit ?? DistanceRequestUtils.getRateForP2P(currency, transaction).unit;
            const currentDistance = isGPSDistance ? (gpsModifiedDistance ?? distance) : distance;
            const distanceInMeters = DistanceRequestUtils.convertToDistanceInMeters(currentDistance, unit);
            const distanceInDistanceUnit = roundToTwoDecimalPlaces(DistanceRequestUtils.convertDistanceUnit(distanceInMeters, distanceUnit));
            setMoneyRequestDistance(transactionID, distanceInDistanceUnit, true, distanceUnit);
        }

        setMoneyRequestParticipantsFromReport(transactionID, targetReport, currentUserAccountID).then(() => {
            Navigation.navigate(ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.CREATE, iouTypeTrackOrSubmit, transactionID, targetReport?.reportID));
        });
    } else {
        navigateToParticipantPage(iouType, transactionID, reportID);
    }
}

export default handleMoneyRequestStepDistanceNavigation;
