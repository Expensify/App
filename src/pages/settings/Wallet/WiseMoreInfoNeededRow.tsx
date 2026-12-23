import ConnectionStatusMessage from '@components/ConnectionStatusMessage';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import {isWiseDirectDebitRequired} from '@libs/BankAccountUtils';
import getWiseOnboardingStatusRoute from '@libs/Navigation/helpers/getWiseOnboardingStatusRoute';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';

/**
 * The Wallet bank account row's prompt for an account Wise waits on the admin for, before it can enable global reimbursements.
 */
type WiseMoreInfoNeededRowProps = {
    bankAccountID: number;
};

/**
 * Prompts the admin under the Wallet bank account row to send Wise the info it asked for, or to authorize it to debit the account, so global reimbursements can be enabled.
 * It renders like the bank account's connection status message, so the prompts under one bank account look the same.
 */
function WiseMoreInfoNeededRow({bankAccountID}: WiseMoreInfoNeededRowProps) {
    const {translate} = useLocalize();
    const [isDirectDebitRequired] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST, {selector: (bankAccountList) => isWiseDirectDebitRequired(bankAccountList?.[bankAccountID])});

    return (
        <ConnectionStatusMessage
            message={translate(isDirectDebitRequired ? 'walletPage.wiseDirectDebitRequired' : 'walletPage.wiseMoreInfoNeeded')}
            statusTone="success"
            actionText={translate('common.review')}
            onActionPress={() => Navigation.navigate(getWiseOnboardingStatusRoute(bankAccountID))}
            actionSentryLabel={CONST.SENTRY_LABEL.SETTINGS_WALLET.WISE_MORE_INFO_NEEDED_REVIEW}
            // The bank account row's group already pads the messages under it
            shouldIncludeHorizontalPadding={false}
        />
    );
}

export default WiseMoreInfoNeededRow;
