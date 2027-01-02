import {undeleteTransactions} from '@libs/actions/Transaction';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import {personalAndWorkspaceCardListSelector} from '@selectors/Card';
import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import Onyx from 'react-native-onyx';

import {useCurrencyListActions} from './useCurrencyList';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDelegateAccountID from './useDelegateAccountID';
import useOnyx from './useOnyx';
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
    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const [reports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const [selfDMReportID] = useOnyx(ONYXKEYS.SELF_DM_REPORT_ID);
    const [selfDMReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(selfDMReportID)}`);
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();

    return async (transactions: Transaction[]) => {
        const transactionIDs = transactions.map((transaction) => transaction.transactionID);
        const [policyTagList, introSelected, rules, cardList, workspaceCards] = await Onyx.multiGet([
            `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy?.id}`,
            ONYXKEYS.NVP_INTRO_SELECTED,
            ONYXKEYS.COLLECTION.RULE,
            ONYXKEYS.CARD_LIST,
            ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST,
        ]);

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
            allTransactionViolation: transactionViolations,
            reports,
            rules,
            cardList,
            searchCardList: personalAndWorkspaceCardListSelector(cardList, workspaceCards),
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
