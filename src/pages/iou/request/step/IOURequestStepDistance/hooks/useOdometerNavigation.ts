import type {LocaleContextProps} from '@components/LocaleContextProvider';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useLocalize from '@hooks/useLocalize';
import useMoneyRequestParticipantsPolicyTags from '@hooks/useMoneyRequestParticipantsPolicyTags';
import useMoneyRequestPolicyTagsForReport from '@hooks/useMoneyRequestPolicyTagsForReport';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import type {FlowNavigation} from '@libs/Navigation/helpers/closeFlowOnReturn';
import {rand64} from '@libs/NumberUtils';
import {generateReportID, isMoneyRequestReport as isMoneyRequestReportReportUtils} from '@libs/ReportUtils';

import handleMoneyRequestStepDistanceNavigation from '@pages/iou/request/step/IOURequestStepDistance/handleMoneyRequestStepDistanceNavigation';

import type {IOUAction, IOUType} from '@src/CONST';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {OdometerDraft, PersonalDetailsList, Policy, Report, Transaction} from '@src/types/onyx';
import type {ReportAttributesDerivedValue} from '@src/types/onyx/DerivedValues';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type {Unit} from '@src/types/onyx/Policy';

import type {OnyxEntry} from 'react-native-onyx';

import {hasSeenTourSelector, isTrackIntentUserSelector} from '@selectors/Onboarding';
import {reportPreviewActionsSelector} from '@selectors/ReportAction';
import {validTransactionDraftIDsSelector} from '@selectors/TransactionDraft';
import Onyx from 'react-native-onyx';

type UseOdometerNavigationParams = {
    /** Type of IOU flow (request, split, track, etc.). */
    iouType: IOUType;

    /** Route param: the IOU action (create / edit). */
    action: IOUAction;

    /** The chat/expense report that owns this transaction. */
    report: OnyxEntry<Report>;

    /** The workspace policy this transaction belongs to, if any. */
    policy: OnyxEntry<Policy>;

    /** The transaction being submitted. */
    transaction: OnyxEntry<Transaction>;

    /** Route param: the originating reportID. */
    reportID: string;

    /** Route param: the transactionID being acted upon. */
    transactionID: string;

    /** Derived report attributes used by the navigation utility for participant resolution. */
    reportAttributesDerived: ReportAttributesDerivedValue['reports'] | undefined;

    /** All personal details — used to resolve participants when there is no policy. */
    personalDetails: OnyxEntry<PersonalDetailsList>;

    /** Current user's email — passed through to the navigation util. */
    currentUserLogin: string;

    /** Current user's account ID — passed through to the navigation util. */
    currentUserAccountID: number;

    /** Current user's personal details — passed through to the navigation util. */
    currentUserPersonalDetails: CurrentUserPersonalDetails;

    /** Current user's localCurrencyCode — passed through to the navigation util for draft-workspace creation. */
    currentUserLocalCurrency: string | undefined;

    /** Optional report to return to after submission completes. */
    backToReport: string | undefined;

    /** True when the quick-action flow should bypass the confirmation screen. */
    shouldSkipConfirmation: boolean;

    /** Fallback policy when the transaction has no associated workspace. */
    defaultExpensePolicy: OnyxEntry<Policy>;

    /** True when the parent report is archived — disables certain submit paths. */
    isArchived: boolean;

    /** True when the personal policy auto-creates and submits reports. */
    isAutoReporting: boolean;

    /** Locale translator for any user-facing strings the navigation may surface. */
    translate: LocaleContextProps['translate'];

    /** Concierge / self-DM report — used as the destination for unreported expenses. */
    selfDMReport: OnyxEntry<Report>;

    /** Resolved policy from `usePolicyForMovingExpenses` — the workspace a new report should land in. */
    policyForMovingExpenses: OnyxEntry<Policy>;

    /** Personal policy's output currency — used as the fallback when no workspace is selected. */
    personalOutputCurrency: string | undefined;
};

type NavigateOptions = {
    /** Start odometer reading entered by the user, parsed to a number. */
    odometerStart: number;

    /** End odometer reading entered by the user, parsed to a number. */
    odometerEnd: number;

    /** Unit the readings were entered in, which can differ from the current rate's unit. */
    odometerUnit: Unit | undefined;

    /** Computed distance (`end − start`, rounded to two decimals). */
    odometerDistance: number;

    /** Display unit chosen for the policy's mileage rate (mi or km). */
    unit: Unit | undefined;

    /** Save-for-later draft (if any) — passed through so the navigation utility can clear it once the expense submits successfully. */
    previousOdometerDraft: OnyxEntry<OdometerDraft>;

    /** Navigation of the whole flow, so a submit that starts after the press can tell whether the user has left it. */
    flowNavigation: FlowNavigation | undefined;
};

function useOdometerNavigation({
    iouType,
    action,
    report,
    policy,
    transaction,
    reportID,
    transactionID,
    reportAttributesDerived,
    personalDetails,
    currentUserLogin,
    currentUserAccountID,
    currentUserPersonalDetails,
    currentUserLocalCurrency,
    backToReport,
    shouldSkipConfirmation,
    defaultExpensePolicy,
    isArchived,
    isAutoReporting,
    translate,
    selfDMReport,
    policyForMovingExpenses,
    personalOutputCurrency,
}: UseOdometerNavigationParams): (options: NavigateOptions) => Promise<void> {
    const {isOffline} = useNetwork();
    const {isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const reportIDToCheck = isMoneyRequestReportReportUtils(report) ? report?.chatReportID : report?.reportID;
    const [reportDraft] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${reportIDToCheck}`);
    const [chatReportPreviewActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportIDToCheck}`, {selector: reportPreviewActionsSelector});
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const {formatPhoneNumber, dateFnsLocale} = useLocalize();
    const policyTagList = useMoneyRequestPolicyTagsForReport({report, currentUserAccountID});

    const {participants, participantsPolicyTags} = useMoneyRequestParticipantsPolicyTags({
        dateFnsLocale,
        currentUserAccountID,
        report,
        policy,
        personalDetails,
        conciergeReportID,
        isArchived,
        reportAttributesDerived,
        reportDraft,
        translate,
    });

    const delegateAccountID = useDelegateAccountID();
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const [reportPolicyDraft] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${getNonEmptyStringOnyxID(report?.policyID)}`);

    return async ({odometerStart, odometerEnd, odometerUnit, odometerDistance, unit, previousOdometerDraft, flowNavigation}: NavigateOptions) => {
        const optimisticTransactionID = rand64();
        const optimisticChatReportID = selfDMReport?.reportID ?? generateReportID();
        const [
            lastSelectedDistanceRates,
            quickAction,
            policyRecentlyUsedCurrencies,
            amountOwed,
            userBillingGracePeriodEnds,
            ownerBillingGracePeriodEnd,
            rules,
            recentWaypoints,
            introSelected,
            allTransactionDrafts,
            onboarding,
            conciergeChat,
        ] = await Onyx.multiGet([
            ONYXKEYS.NVP_LAST_SELECTED_DISTANCE_RATES,
            ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
            ONYXKEYS.RECENTLY_USED_CURRENCIES,
            ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
            ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
            ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
            ONYXKEYS.COLLECTION.RULE,
            ONYXKEYS.NVP_RECENT_WAYPOINTS,
            ONYXKEYS.NVP_INTRO_SELECTED,
            ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
            ONYXKEYS.NVP_ONBOARDING,
            `${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`,
        ]);

        handleMoneyRequestStepDistanceNavigation({
            isVendorMatchingBetaEnabled,
            getCurrencyDecimals,
            iouType,
            action,
            report,
            isDraftChatReport: !!reportDraft,
            policy,
            transaction,
            reportID,
            transactionID,
            personalDetails,
            currentUserLogin,
            currentUserAccountID,
            currentUserPersonalDetails,
            currentUserLocalCurrency,
            backToReport,
            shouldSkipConfirmation,
            defaultExpensePolicy,
            isArchivedExpenseReport: isArchived,
            isAutoReporting,
            isASAPSubmitBetaEnabled: false,
            transactionViolations,
            lastSelectedDistanceRates,
            translate,
            quickAction,
            policyRecentlyUsedCurrencies,
            introSelected,
            isOffline,
            selfDMReport,
            policyForMovingExpenses,
            odometerStart,
            odometerEnd,
            odometerUnit,
            odometerDistance,
            previousOdometerDraft,
            recentWaypoints,
            unit,
            personalOutputCurrency,
            draftTransactionIDs: validTransactionDraftIDsSelector(allTransactionDrafts),
            isSelfTourViewed: hasSeenTourSelector(onboarding),
            amountOwed,
            userBillingGracePeriodEnds,
            ownerBillingGracePeriodEnd,
            conciergeChat,
            optimisticTransactionID,
            optimisticChatReportID,
            isTrackIntentUser: isTrackIntentUserSelector(introSelected),
            delegateAccountID,
            policyTagList,
            formatPhoneNumber,
            getCurrencySymbol,
            participants,
            participantsPolicyTags,
            rules,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
            chatReportPreviewActions,
            existingTransactionDraft: allTransactionDrafts?.[`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`],
            policyDraft: reportPolicyDraft,
            flowNavigation,
        });
    };
}

export default useOdometerNavigation;
