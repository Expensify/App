import {useSearchSelectionActions} from '@components/Search/SearchContext';
import type {SelectedReports} from '@components/Search/types';

import {bulkDuplicateReports} from '@libs/actions/IOU/Duplicate';
import {getMoneyRequestParticipantsFromReport} from '@libs/actions/IOU/MoneyRequest';
import Log from '@libs/Log';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import {hasSeenTourSelector, isTrackIntentUserSelector} from '@selectors/Onboarding';
import {policyExpenseChatSelector} from '@selectors/Report';
import Onyx from 'react-native-onyx';

import {useCurrencyListActions} from './useCurrencyList';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDefaultExpensePolicy from './useDefaultExpensePolicy';
import useDelegateAccountID from './useDelegateAccountID';
import useLocalize from './useLocalize';
import useOnyx from './useOnyx';
import usePermissions from './usePermissions';
import {useGetPersonalDetailsByLogin} from './usePersonalDetailByLogin';
import {usePersonalDetailsByIDs} from './usePersonalDetails';

type UseBulkDuplicateReportActionParams = {
    selectedReports: SelectedReports[];
    allReports: OnyxCollection<Report> | undefined;
    allTransactions: OnyxCollection<Transaction>;
    searchData: Record<string, unknown> | undefined;
};

function useBulkDuplicateReportAction({selectedReports, allReports, allTransactions, searchData}: UseBulkDuplicateReportActionParams) {
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const defaultExpensePolicy = useDefaultExpensePolicy();
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const {translate, formatPhoneNumber} = useLocalize();
    const {getCurrencyDecimals} = useCurrencyListActions();

    const [quickAction] = useOnyx(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE);
    const [policyRecentlyUsedCurrencies] = useOnyx(ONYXKEYS.RECENTLY_USED_CURRENCIES);
    const [isSelfTourViewed = false] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: hasSeenTourSelector});
    const [recentWaypoints] = useOnyx(ONYXKEYS.NVP_RECENT_WAYPOINTS);
    const [allTransactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [allPolicyCategories] = useOnyx(ONYXKEYS.COLLECTION.POLICY_CATEGORIES);
    const [allPolicyTags] = useOnyx(ONYXKEYS.COLLECTION.POLICY_TAGS);
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [activePolicyExpenseChat] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {selector: policyExpenseChatSelector(currentUserPersonalDetails.accountID, defaultExpensePolicy?.id)});
    const [personalDetails] = usePersonalDetailsByIDs(
        [
            activePolicyExpenseChat,
            ...selectedReports.map((selectedReport) => allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${selectedReport.chatReportID ?? selectedReport.parentReportID}`]),
        ].map((chatReport) => getMoneyRequestParticipantsFromReport(chatReport, currentUserPersonalDetails.accountID).at(0)?.accountID),
    );
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);

    const handleDuplicateReports = () => {
        bulkDuplicateReports({
            isVendorMatchingBetaEnabled,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
            selectedReports,
            allReports: allReports ?? {},
            searchData,
            allPolicies,
            allTransactions,
            allPolicyCategories,
            allPolicyTags,
            defaultExpensePolicy,
            activePolicyExpenseChat,
            ownerPersonalDetails: currentUserPersonalDetails,
            isASAPSubmitBetaEnabled,
            personalDetails,
            quickAction,
            policyRecentlyUsedCurrencies: policyRecentlyUsedCurrencies ?? [],
            isSelfTourViewed,
            transactionViolations: allTransactionViolations,
            translate,
            recentWaypoints,
            currentUserLogin: currentUserPersonalDetails.login ?? '',
            currentUserAccountID: currentUserPersonalDetails?.accountID,
            getActiveSessionAccountID: () => Onyx.get(ONYXKEYS.SESSION).then((session) => session?.accountID),
            isTrackIntentUser,
            delegateAccountID,
            formatPhoneNumber,
            getCurrencyDecimals,
            conciergeChat,
            rules,
        }).catch((error: unknown) => {
            Log.warn('[useBulkDuplicateReportAction] Failed to duplicate the selected reports', {error});
        });

        clearSelectedTransactions(undefined, true);
    };

    return handleDuplicateReports;
}

export default useBulkDuplicateReportAction;
