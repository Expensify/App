import {useSearchQueryContext} from '@components/Search/SearchContext';

import {undeleteTransactions} from '@libs/actions/Transaction';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction, TransactionViolations} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import Onyx from 'react-native-onyx';

import {useCurrencyListActions} from './useCurrencyList';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDelegateAccountID from './useDelegateAccountID';
import useOnyx, {getSnapshotKeyData} from './useOnyx';
import usePermissions from './usePermissions';
import {useGetPersonalDetailsByLogin} from './usePersonalDetailByLogin';

function useUndeleteTransactions() {
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const [personalPolicyID] = useOnyx(ONYXKEYS.PERSONAL_POLICY_ID);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${personalPolicyID}`);
    const [selfDMReportID] = useOnyx(ONYXKEYS.SELF_DM_REPORT_ID);
    const [selfDMReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(selfDMReportID)}`);
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const {currentSearchHash} = useSearchQueryContext();

    return async (transactions: Transaction[]) => {
        const transactionIDs = transactions.map((transaction) => transaction.transactionID);
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- deliberately live: the undelete updates and rolls back the live reports, and the Search snapshot below fills in the ones live data doesn't have
        const [policyTagList, introSelected, rules, cardList, liveTransactionViolations, liveReports, searchResults] = await Onyx.multiGet([
            `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy?.id}`,
            ONYXKEYS.NVP_INTRO_SELECTED,
            ONYXKEYS.COLLECTION.RULE,
            ONYXKEYS.CARD_LIST,
            ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS,
            ONYXKEYS.COLLECTION.REPORT,
            `${ONYXKEYS.COLLECTION.SNAPSHOT}${currentSearchHash}`,
        ]);
        const snapshotTransactionViolations =
            searchResults &&
            getSnapshotKeyData<typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS, OnyxCollection<TransactionViolations>>(searchResults, ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
        const snapshotReports = searchResults && getSnapshotKeyData<typeof ONYXKEYS.COLLECTION.REPORT, OnyxCollection<Report>>(searchResults, ONYXKEYS.COLLECTION.REPORT);

        undeleteTransactions({
            isVendorMatchingBetaEnabled,
            transactionIDs,
            isASAPSubmitBetaEnabled,
            accountID: currentUserPersonalDetails.accountID ?? CONST.DEFAULT_NUMBER_ID,
            email: currentUserPersonalDetails.email ?? '',
            currentUserPersonalDetails,
            policy,
            policyTagList,
            transactions,
            allTransactionViolation: {...snapshotTransactionViolations, ...liveTransactionViolations},
            reports: {...snapshotReports, ...liveReports},
            rules,
            cardList,
            selfDMReportActions,
            isTrackIntentUser: isTrackIntentUserSelector(introSelected),
            personalPolicyOutputCurrency: policy?.outputCurrency,
            delegateAccountID,
            getCurrencyDecimals,
            getCurrencySymbol,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
        });
    };
}

export default useUndeleteTransactions;
