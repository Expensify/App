import BaseWidgetItem from '@components/BaseWidgetItem';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import {isWiseDirectDebitRequired} from '@libs/BankAccountUtils';
import getWiseOnboardingStatusRoute from '@libs/Navigation/helpers/getWiseOnboardingStatusRoute';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';

/**
 * The Home time-sensitive task for a bank account Wise waits on the admin for.
 */
type VerifyWiseBankAccountProps = {
    /** The bank account Wise waits on the admin for */
    bankAccountID: number;

    /** Empty when the account number is not loaded, which leaves the subtitle out instead of naming no digits */
    bankAccountLastFour: string;
};

/** Asks the admin to send Wise the info it needs, or to authorize it to debit the bank account, before global reimbursements can be enabled on it */
function VerifyWiseBankAccount({bankAccountID, bankAccountLastFour}: VerifyWiseBankAccountProps) {
    const {translate} = useLocalize();
    const [isDirectDebitRequired] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST, {selector: (bankAccountList) => isWiseDirectDebitRequired(bankAccountList?.[bankAccountID])});
    const icons = useMemoizedLazyExpensifyIcons(['GlobeWithCard']);

    return (
        <BaseWidgetItem
            sentryLabel={CONST.SENTRY_LABEL.HOME_PAGE.TIME_SENSITIVE_ITEM.VERIFY_WISE_BANK_ACCOUNT}
            buttonSentryLabel={CONST.SENTRY_LABEL.HOME_PAGE.TIME_SENSITIVE_ITEM_BUTTON.VERIFY_WISE_BANK_ACCOUNT}
            icon={icons.GlobeWithCard}
            title={translate(isDirectDebitRequired ? 'homePage.timeSensitiveSection.verifyWiseBankAccount.directDebitTitle' : 'homePage.timeSensitiveSection.verifyWiseBankAccount.title')}
            subtitle={bankAccountLastFour ? translate('homePage.timeSensitiveSection.verifyWiseBankAccount.subtitle', {bankAccountLastFour}) : undefined}
            ctaText={translate('homePage.forYouSection.begin')}
            onCtaPress={() => Navigation.navigate(getWiseOnboardingStatusRoute(bankAccountID))}
            buttonVariant={CONST.BUTTON_VARIANT.SUCCESS}
        />
    );
}

export default VerifyWiseBankAccount;
