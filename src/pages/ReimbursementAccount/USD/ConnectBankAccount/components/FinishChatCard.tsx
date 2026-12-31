import MenuItemNavigation from '@components/MenuItem/presets/MenuItemNavigation';
import ScrollView from '@components/ScrollView';
import Section from '@components/Section';
import Text from '@components/Text';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import {useMemoizedLazyExpensifyIcons, useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import useResetBankAccountModal from '@hooks/useResetBankAccountModal';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';

import {goToWithdrawalAccountSetupStep, setBankAccountSubStep} from '@userActions/BankAccounts';
import {navigateToConciergeChat} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type {Policy, ReimbursementAccount} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import React from 'react';
import {View} from 'react-native';

import Enable2FACard from './Enable2FACard';

type FinishChatCardProps = {
    /** Bank account currently in setup */
    reimbursementAccount?: ReimbursementAccount;

    /** Boolean required to display Enable2FACard component */
    requiresTwoFactorAuth: boolean;

    /** The policy which the user has access to and which the report is tied to */
    policy: OnyxEntry<Policy>;

    /** Route to return to when navigating back out of the flow */
    backTo?: Route;
};

function FinishChatCard({requiresTwoFactorAuth, reimbursementAccount, policy, backTo}: FinishChatCardProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [conciergePersonalDetails] = usePersonalDetailsByIDs([CONST.ACCOUNT_ID.CONCIERGE]);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const isSelfTourViewed = guidedSetupAndTourStatus?.isSelfTourViewed;
    const hasCompletedGuidedSetupFlow = guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow;
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();

    const showResetBankAccountModal = useResetBankAccountModal({
        reimbursementAccount,
        isNonUSDWorkspace: false,
    });

    const handleNavigateToConciergeChat = () =>
        navigateToConciergeChat({
            conciergeReportID,
            introSelected,
            currentUserAccountID,
            isSelfTourViewed,
            hasCompletedGuidedSetupFlow,
            conciergePersonalDetails,
            shouldDismissModal: true,
            reportActionID: reimbursementAccount?.achData?.ACHRequestReportActionID,
        });

    const icons = useMemoizedLazyExpensifyIcons(['ChatBubble', 'Pencil', 'RotateLeft']);
    const illustrations = useMemoizedLazyIllustrations(['ConciergeBubble']);

    return (
        <ScrollView style={[styles.flex1]}>
            <Section
                title={translate('workspace.bankAccount.letsFinishInChat')}
                icon={illustrations.ConciergeBubble}
                containerStyles={styles.mb8}
                titleStyles={[styles.mb3]}
            >
                <Text style={styles.mb6}>{translate('connectBankAccountStep.letsChatText')}</Text>
                <View style={styles.mhn5}>
                    <MenuItemNavigation
                        sentryLabel={CONST.SENTRY_LABEL.REIMBURSEMENT_ACCOUNT.CONNECT_BANK_ACCOUNT_FINISH_IN_CHAT}
                        icon={icons.ChatBubble}
                        title={translate('workspace.bankAccount.finishInChat')}
                        onPress={handleNavigateToConciergeChat}
                    />
                    <MenuItemNavigation
                        sentryLabel={CONST.SENTRY_LABEL.REIMBURSEMENT_ACCOUNT.CONNECT_BANK_ACCOUNT_UPDATE_DETAILS}
                        icon={icons.Pencil}
                        title={translate('workspace.bankAccount.updateDetails')}
                        onPress={() => {
                            setBankAccountSubStep(CONST.BANK_ACCOUNT.SETUP_TYPE.MANUAL).then(() => {
                                goToWithdrawalAccountSetupStep(CONST.BANK_ACCOUNT.STEP.REQUESTOR);
                                Navigation.navigate(
                                    ROUTES.BANK_ACCOUNT_USD_SETUP.getRoute({
                                        policyID: policy?.id,
                                        page: CONST.BANK_ACCOUNT.PAGE_NAMES.REQUESTOR,
                                        subPage: CONST.BANK_ACCOUNT.PERSONAL_INFO_STEP.SUB_PAGE_NAMES.FULL_NAME,
                                        backTo,
                                    }),
                                );
                            });
                        }}
                    />
                    <MenuItemNavigation
                        sentryLabel={CONST.SENTRY_LABEL.REIMBURSEMENT_ACCOUNT.CONNECT_BANK_ACCOUNT_START_OVER}
                        icon={icons.RotateLeft}
                        title={translate('workspace.bankAccount.startOver')}
                        onPress={showResetBankAccountModal}
                    />
                </View>
            </Section>
            {!requiresTwoFactorAuth && <Enable2FACard />}
        </ScrollView>
    );
}

export default FinishChatCard;
