/**
 * What the Wise setup shows an admin whose shared bank account another admin is already setting up, naming that admin so they know who to ask.
 */
import ConfirmationPage from '@components/ConfirmationPage';
import FixedFooter from '@components/FixedFooter';
import FSClassView from '@components/FSClassView';
import RenderHTML from '@components/RenderHTML';

import useChatWithAgent from '@hooks/useChatWithAgent';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import useThemeStyles from '@hooks/useThemeStyles';

import {getLastFourDigits} from '@libs/BankAccountUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import lodashEscape from 'lodash/escape';
import React from 'react';

type WiseSetupInProgressContentProps = {
    bankAccountID: number;

    /** The admin who is setting up Wise on their own copy of the shared bank account */
    adminAccountID: number;

    onDone: () => void;
};

function WiseSetupInProgressContent({bankAccountID, adminAccountID, onDone}: WiseSetupInProgressContentProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const illustrations = useMemoizedLazyIllustrations(['NotebookGremlin']);
    const [admin] = usePersonalDetail(adminAccountID, (personalDetail) => ({
        displayName: personalDetail?.displayName,
        login: personalDetail?.login,
        firstName: personalDetail?.firstName,
    }));
    const [accountNumber = ''] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST, {selector: (bankAccountList) => bankAccountList?.[bankAccountID]?.accountData?.accountNumber});
    const chatWithAdmin = useChatWithAgent();

    const lastFourDigits = getLastFourDigits(accountNumber);
    const adminName = admin?.displayName ?? admin?.login ?? '';
    const adminFirstName = admin?.firstName ? admin.firstName : adminName;

    return (
        <ConfirmationPage>
            <ConfirmationPage.Content style={styles.ph5}>
                <ConfirmationPage.Illustration illustration={illustrations.NotebookGremlin} />
                <ConfirmationPage.Heading>{translate('walletPage.wiseOnboarding.setupInProgress.heading')}</ConfirmationPage.Heading>
                <FSClassView
                    forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                    style={[styles.renderHTML, styles.w100]}
                >
                    <RenderHTML
                        html={
                            adminName
                                ? translate('walletPage.wiseOnboarding.setupInProgress.description', lodashEscape(adminName), lodashEscape(adminFirstName), lastFourDigits)
                                : translate('walletPage.wiseOnboarding.setupInProgress.descriptionWithoutAdmin', lastFourDigits)
                        }
                    />
                </FSClassView>
            </ConfirmationPage.Content>
            <FixedFooter>
                {!!adminName && (
                    <ConfirmationPage.SecondaryButton
                        text={translate('walletPage.wiseOnboarding.setupInProgress.messageAdmin', adminFirstName)}
                        sentryLabel={CONST.SENTRY_LABEL.WISE_ONBOARDING_SETUP_IN_PROGRESS.MESSAGE_ADMIN}
                        onPress={() => chatWithAdmin(adminAccountID)}
                    />
                )}
                <ConfirmationPage.PrimaryButton
                    text={translate('common.buttonConfirm')}
                    sentryLabel={CONST.SENTRY_LABEL.WISE_ONBOARDING_SETUP_IN_PROGRESS.GOT_IT}
                    onPress={onDone}
                />
            </FixedFooter>
        </ConfirmationPage>
    );
}

export default WiseSetupInProgressContent;
