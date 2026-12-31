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
import type {Route} from '@src/ROUTES';
import type {IntroSelected, PersonalDetailsList, Policy, RecentWaypoint, Report, Transaction} from '@src/types/onyx';
import type {ReportAttributesDerivedValue} from '@src/types/onyx/DerivedValues';
import type {Participant} from '@src/types/onyx/IOU';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type {WaypointCollection} from '@src/types/onyx/Transaction';

import type {OnyxEntry} from 'react-native-onyx';

import {hasSeenTourSelector, isTrackIntentUserSelector} from '@selectors/Onboarding';
import {reportPreviewActionsSelector} from '@selectors/ReportAction';
import {validTransactionDraftIDsSelector} from '@selectors/TransactionDraft';

type UseDistanceNavigationParams = {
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

    /** All waypoints currently in the editor (including any optimistic ones). */
    waypoints: WaypointCollection;

    /** Current user's email — passed through to the navigation util. */
    currentUserLogin: string;

    /** Current user's account ID — passed through to the navigation util. */
    currentUserAccountID: number;

    /** Current user's personal details — passed through to the navigation util. */
    currentUserPersonalDetails: CurrentUserPersonalDetails;

    /** Current user's localCurrencyCode — passed through to the navigation util for draft-workspace creation. */
    currentUserLocalCurrency: string | undefined;

    /** Optional route to return to instead of going forward. */
    backTo: Route | undefined;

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

    /** True when the ASAP-submit beta is enabled. */
    isASAPSubmitBetaEnabled: boolean;

    /** Setter that primes amount + split shares before navigation; provided by `useDistanceRequestData`. */
    setDistanceRequestData: (participants: Participant[]) => void;

    /** Locale translator for any user-facing strings the navigation may surface. */
    translate: LocaleContextProps['translate'];

    /** Concierge / self-DM report — used as the destination for unreported expenses. */
    selfDMReport: OnyxEntry<Report>;

    /** Resolved policy from `usePolicyForMovingExpenses` — the workspace a new report should land in. */
    policyForMovingExpenses: OnyxEntry<Policy>;

    /** Recently-used waypoints — passed through so the next screen can suggest them. */
    recentWaypoints: OnyxEntry<RecentWaypoint[]>;

    /** Onboarding selection — passed through to downstream API calls. */
    introSelected: OnyxEntry<IntroSelected>;
};

function useDistanceNavigation({
    iouType,
    action,
    report,
    policy,
    transaction,
    reportID,
    transactionID,
    reportAttributesDerived,
    personalDetails,
    waypoints,
    currentUserLogin,
    currentUserAccountID,
    currentUserPersonalDetails,
    currentUserLocalCurrency,
    backTo,
    backToReport,
    shouldSkipConfirmation,
    defaultExpensePolicy,
    isArchived,
    isAutoReporting,
    isASAPSubmitBetaEnabled,
    setDistanceRequestData,
    translate,
    selfDMReport,
    policyForMovingExpenses,
    recentWaypoints,
    introSelected,
}: UseDistanceNavigationParams): (flowNavigation?: FlowNavigation) => void {
    const {isOffline} = useNetwork();
    const {isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const [lastSelectedDistanceRates] = useOnyx(ONYXKEYS.NVP_LAST_SELECTED_DISTANCE_RATES);
    const [quickAction] = useOnyx(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE);
    const [policyRecentlyUsedCurrencies] = useOnyx(ONYXKEYS.RECENTLY_USED_CURRENCIES);
    const [draftTransactionIDs] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT, {selector: validTransactionDraftIDsSelector});
    const [isSelfTourViewed] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: hasSeenTourSelector});
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [amountOwed] = useOnyx(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED);
    const [userBillingGracePeriodEnds] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END);
    const [ownerBillingGracePeriodEnd] = useOnyx(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END);
    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const reportIDToCheck = isMoneyRequestReportReportUtils(report) ? report?.chatReportID : report?.reportID;
    const [reportDraft] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${reportIDToCheck}`);
    const [chatReportPreviewActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportIDToCheck}`, {selector: reportPreviewActionsSelector});
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const [reusableDistanceRoutes] = useOnyx(ONYXKEYS.REUSABLE_DISTANCE_ROUTES);
    const [existingTransactionDraft] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`);
    const [reportPolicyDraft] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${getNonEmptyStringOnyxID(report?.policyID)}`);

    const delegateAccountID = useDelegateAccountID();
    const {formatPhoneNumber, dateFnsLocale} = useLocalize();
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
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

    return (flowNavigation?: FlowNavigation) => {
        const optimisticTransactionID = rand64();
        const optimisticChatReportID = selfDMReport?.reportID ?? generateReportID();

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
            waypoints,
            currentUserLogin,
            currentUserAccountID,
            currentUserPersonalDetails,
            currentUserLocalCurrency,
            backTo,
            backToReport,
            shouldSkipConfirmation,
            defaultExpensePolicy,
            isArchivedExpenseReport: isArchived,
            isAutoReporting,
            isASAPSubmitBetaEnabled,
            transactionViolations,
            lastSelectedDistanceRates,
            setDistanceRequestData,
            translate,
            quickAction,
            policyRecentlyUsedCurrencies,
            introSelected,
            isOffline,
            selfDMReport,
            policyForMovingExpenses,
            recentWaypoints,
            draftTransactionIDs,
            isSelfTourViewed: !!isSelfTourViewed,
            amountOwed,
            userBillingGracePeriodEnds,
            ownerBillingGracePeriodEnd,
            conciergeChat,
            optimisticTransactionID,
            optimisticChatReportID,
            isTrackIntentUser,
            delegateAccountID,
            policyTagList,
            formatPhoneNumber,
            getCurrencySymbol,
            participants,
            participantsPolicyTags,
            rules,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
            reusableDistanceRoutes,
            chatReportPreviewActions,
            existingTransactionDraft,
            policyDraft: reportPolicyDraft,
            flowNavigation,
        });
    };
}

export default useDistanceNavigation;
