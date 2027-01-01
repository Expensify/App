import BaseWidgetItem from '@components/BaseWidgetItem';

import useConfirmModal from '@hooks/useConfirmModal';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';

import {pressLockedBankAccount} from '@libs/actions/BankAccounts';
import {navigateToConciergeChat} from '@libs/actions/Report';
import {showUnlockAlreadyRequestedModal} from '@libs/BankAccountUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import {accountIDSelector} from '@selectors/Session';
import React from 'react';
import Onyx from 'react-native-onyx';

type UnlockBankAccountProps = {
    /** The ID of the locked bank account */
    bankAccountID: number;

    /** The policy name — undefined means personal account (subtitle: 'Wallet') */
    policyName?: string;
};

function UnlockBankAccount({bankAccountID, policyName}: UnlockBankAccountProps) {
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['BankLock']);
    const [conciergePersonalDetails] = usePersonalDetailsByIDs([CONST.ACCOUNT_ID.CONCIERGE]);
    const delegateAccountID = useDelegateAccountID();
    const {showConfirmModal} = useConfirmModal();

    const title = policyName ? translate('homePage.timeSensitiveSection.unlockBankAccount.workspaceTitle') : translate('homePage.timeSensitiveSection.unlockBankAccount.personalTitle');

    const subtitle = policyName
        ? translate('homePage.timeSensitiveSection.unlockBankAccount.workspaceSubtitle', {policyName})
        : translate('homePage.timeSensitiveSection.unlockBankAccount.personalSubtitle');

    const unlockBankAccount = async () => {
        const [unlockRequestedAt, conciergeReportID, initiatingBankAccountUnlock, introSelected, onboarding, session] = await Onyx.multiGet([
            `${ONYXKEYS.COLLECTION.NVP_LOCKED_VBA_UNLOCK_REQUESTED}${bankAccountID}`,
            ONYXKEYS.CONCIERGE_REPORT_ID,
            ONYXKEYS.INITIATING_BANK_ACCOUNT_UNLOCK,
            ONYXKEYS.NVP_INTRO_SELECTED,
            ONYXKEYS.NVP_ONBOARDING,
            ONYXKEYS.SESSION,
        ]);
        if (unlockRequestedAt) {
            showUnlockAlreadyRequestedModal(showConfirmModal, translate);
            return;
        }
        const {isSelfTourViewed, hasCompletedGuidedSetupFlow} = guidedSetupAndTourStatusSelector(onboarding);
        const currentUserAccountID = accountIDSelector(session) ?? CONST.DEFAULT_NUMBER_ID;
        pressLockedBankAccount(bankAccountID, translate, conciergeReportID, delegateAccountID, initiatingBankAccountUnlock);
        navigateToConciergeChat({conciergeReportID, introSelected, currentUserAccountID, isSelfTourViewed, hasCompletedGuidedSetupFlow, conciergePersonalDetails});
    };

    return (
        <BaseWidgetItem
            sentryLabel={CONST.SENTRY_LABEL.HOME_PAGE.TIME_SENSITIVE_ITEM.UNLOCK_BANK_ACCOUNT}
            buttonSentryLabel={CONST.SENTRY_LABEL.HOME_PAGE.TIME_SENSITIVE_ITEM_BUTTON.UNLOCK_BANK_ACCOUNT}
            icon={icons.BankLock}
            title={title}
            subtitle={subtitle}
            ctaText={translate('homePage.timeSensitiveSection.ctaFix')}
            onCtaPress={unlockBankAccount}
            buttonVariant={CONST.BUTTON_VARIANT.DANGER}
        />
    );
}

export default UnlockBankAccount;
