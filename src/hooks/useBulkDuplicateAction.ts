import {useSearchSelectionActions} from '@components/Search/SearchContext';

import {bulkDuplicateExpenses} from '@libs/actions/IOU/Duplicate';
import {getReportFromSearchSnapshot} from '@libs/actions/Search';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Navigation from '@libs/Navigation/Navigation';
import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import {canDuplicateExpenseIntoSourceReport} from '@libs/ReportUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';

import {getMoneyRequestParticipantsFromReport} from '@userActions/IOU/MoneyRequest';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy, Report, Transaction} from '@src/types/onyx';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {hasSeenTourSelector} from '@selectors/Onboarding';
import {policyExpenseChatSelector} from '@selectors/Report';
import {validTransactionDraftsSelector} from '@selectors/TransactionDraft';
import Onyx from 'react-native-onyx';

import {useCurrencyListActions} from './useCurrencyList';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDefaultExpensePolicy from './useDefaultExpensePolicy';
import useDelegateAccountID from './useDelegateAccountID';
import useLocalize from './useLocalize';
import useMoneyRequestPolicyTagsForReport from './useMoneyRequestPolicyTagsForReport';
import useOnyx from './useOnyx';
import {getPolicyTagsSelector} from './useParticipantsPolicyTags';
import usePermissions from './usePermissions';
import {useGetPersonalDetailsByLogin} from './usePersonalDetailByLogin';
import {usePersonalDetailsByIDs} from './usePersonalDetails';
import useReportIsArchived from './useReportIsArchived';
import useReportIsWaitingOnBankAccount from './useReportIsWaitingOnBankAccount';

type UseBulkDuplicateActionParams = {
    selectedTransactionsKeys: string[];
    allTransactions: OnyxCollection<Transaction>;
    allReports: OnyxCollection<Report> | undefined;
    searchData: SearchResultDataType | undefined;
    onAfterDuplicate?: () => void;

    /** The expense report the selection was made on, so the copies can stay on it when it can accept them */
    sourceReport?: OnyxEntry<Report>;
    sourceChatReport?: OnyxEntry<Report>;
    sourcePolicy?: OnyxEntry<Policy>;
};

/**
 * Returns the bulk expense duplication handler, which reads its Onyx data when it runs.
 * Designed to be called inside a component that only mounts when the duplicate option is visible,
 * so its useOnyx subscriptions don't exist for users who aren't actively duplicating.
 */
function useBulkDuplicateAction({
    selectedTransactionsKeys,
    allTransactions,
    allReports,
    searchData,
    onAfterDuplicate,
    sourceReport,
    sourceChatReport,
    sourcePolicy,
}: UseBulkDuplicateActionParams) {
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const {accountID, login: currentUserLogin, localCurrencyCode} = currentUserPersonalDetails;
    const delegateAccountID = useDelegateAccountID();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const {formatPhoneNumber} = useLocalize();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const defaultExpensePolicy = useDefaultExpensePolicy();
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);

    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const isSourceReportArchived = useReportIsArchived(sourceReport?.reportID);
    const isSourceChatReportArchived = useReportIsArchived(sourceChatReport?.reportID);
    const isSourceChatIOUReportWaitingOnBankAccount = useReportIsWaitingOnBankAccount(sourceChatReport?.iouReportID);

    // Duplicate target: the source report when every copy comes from it and it can accept them, otherwise the default workspace chat
    const areAllSelectedTransactionsOnSourceReport =
        !!sourceReport?.reportID &&
        selectedTransactionsKeys.every((transactionID) => allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]?.reportID === sourceReport.reportID);
    const canDuplicateIntoSourceReport =
        areAllSelectedTransactionsOnSourceReport &&
        canDuplicateExpenseIntoSourceReport({
            sourceReport,
            chatReport: sourceChatReport,
            policy: sourcePolicy,
            currentUserLogin: currentUserLogin ?? '',
            isSourceReportArchived,
            isChatReportArchived: isSourceChatReportArchived,
            isASAPSubmitBetaEnabled,
            rules,
            isWaitingOnBankAccount: isSourceChatIOUReportWaitingOnBankAccount,
        });
    const [activePolicyExpenseChat] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {selector: policyExpenseChatSelector(accountID, defaultExpensePolicy?.id)});
    const duplicateTargetPolicy = canDuplicateIntoSourceReport ? sourcePolicy : defaultExpensePolicy;
    const duplicateTargetReport = canDuplicateIntoSourceReport ? sourceReport : activePolicyExpenseChat;

    const sourcePolicyIDMap: Record<string, string | undefined> = {};
    for (const transactionID of selectedTransactionsKeys) {
        const transaction = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
        const reportID = transaction?.reportID;
        if (!reportID) {
            continue;
        }
        const report = getReportFromSearchSnapshot(reportID, searchData, allReports);
        sourcePolicyIDMap[transactionID] = report?.policyID;
    }

    const policyTagList = useMoneyRequestPolicyTagsForReport({report: duplicateTargetReport, currentUserAccountID: accountID});
    const participants = getMoneyRequestParticipantsFromReport(duplicateTargetReport, accountID);
    const [personalDetails] = usePersonalDetailsByIDs([participants.at(0)?.accountID]);

    const duplicateSelectedExpenses = async () => {
        const [
            ownerBillingGracePeriodEnd,
            userBillingGracePeriodEnds,
            amountOwed,
            introSelected,
            conciergeChat,
            quickAction,
            policyRecentlyUsedCurrencies,
            onboarding,
            allTransactionDrafts,
            recentWaypoints,
            targetPolicyCategories,
            allPolicyTags,
            targetPolicyDraft,
        ] = await Onyx.multiGet([
            ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
            ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
            ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
            ONYXKEYS.NVP_INTRO_SELECTED,
            `${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`,
            ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
            ONYXKEYS.RECENTLY_USED_CURRENCIES,
            ONYXKEYS.NVP_ONBOARDING,
            ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
            ONYXKEYS.NVP_RECENT_WAYPOINTS,
            `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${getNonEmptyStringOnyxID(duplicateTargetPolicy?.id)}`,
            ONYXKEYS.COLLECTION.POLICY_TAGS,
            `${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${getNonEmptyStringOnyxID(duplicateTargetPolicy?.id)}`,
        ]);
        if (duplicateTargetPolicy && shouldRestrictUserBillableActions(duplicateTargetPolicy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, accountID)) {
            Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(duplicateTargetPolicy.id));
            return;
        }

        const isTrackIntentUser = isTrackOnboardingChoice(introSelected?.choice);
        const targetPolicyTags = allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(duplicateTargetPolicy?.id)}`];
        const participantsPolicyTags = getPolicyTagsSelector(participants)(allPolicyTags);

        bulkDuplicateExpenses({
            isVendorMatchingBetaEnabled,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
            getCurrencyDecimals,
            transactionIDs: selectedTransactionsKeys,
            allTransactions: allTransactions ?? {},
            sourcePolicyIDMap,
            targetPolicy: (duplicateTargetPolicy ?? undefined) as OnyxEntry<Policy>,
            targetPolicyCategories: targetPolicyCategories ?? {},
            targetPolicyTags: targetPolicyTags ?? {},
            targetReport: duplicateTargetReport,
            personalDetails,
            isASAPSubmitBetaEnabled,
            introSelected,
            quickAction,
            policyRecentlyUsedCurrencies: policyRecentlyUsedCurrencies ?? [],
            isSelfTourViewed: hasSeenTourSelector(onboarding),
            transactionDrafts: validTransactionDraftsSelector(allTransactionDrafts),
            recentWaypoints,
            currentUser: {accountID, email: currentUserLogin ?? ''},
            currentUserPersonalDetails,
            currentUserLocalCurrency: localCurrencyCode ?? CONST.CURRENCY.USD,
            isTrackIntentUser,
            delegateAccountID,
            policyTagList,
            formatPhoneNumber,
            participantsPolicyTags,
            conciergeChat,
            rules,
            policyDraft: targetPolicyDraft,
        });

        if (onAfterDuplicate) {
            onAfterDuplicate();
        } else {
            clearSelectedTransactions();
        }
    };

    return duplicateSelectedExpenses;
}

export default useBulkDuplicateAction;
