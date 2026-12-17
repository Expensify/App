/**
 * The status page content while Wise needs details only its own hosted form can collect.
 */
import Button from '@components/Button';
import ConfirmationPage from '@components/ConfirmationPage';
import FixedFooter from '@components/FixedFooter';

import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';
import useWiseEmbeddedFlow from '@hooks/useWiseEmbeddedFlow';

import {getWiseKYCReviewEmbeddedLink, simulateWiseOnboardingEvent} from '@userActions/Wise';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';

import WiseSandboxTestToolCard from './WiseSandboxTestToolCard';

type MoreInfoNeededContentProps = {
    bankAccountID: number;

    /** The status page's own path, where Wise sends the user when its form ends and which the form's mobile screen opens over */
    statusPath: string;
};

function MoreInfoNeededContent({bankAccountID, statusPath}: MoreInfoNeededContentProps) {
    const {embeddedLink, isOffline, openEmbeddedFlow} = useWiseEmbeddedFlow(ONYXKEYS.RAM_ONLY_WISE_KYC_REVIEW_EMBEDDED_LINK, bankAccountID, statusPath, (redirectURL) =>
        getWiseKYCReviewEmbeddedLink(bankAccountID, redirectURL),
    );
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['UserShield']);

    return (
        <ConfirmationPage>
            <ConfirmationPage.Content requestErrors={embeddedLink?.errors}>
                <ConfirmationPage.Illustration illustration={illustrations.UserShield} />
                <ConfirmationPage.Heading>{translate('walletPage.wiseOnboarding.moreInfoNeeded.title')}</ConfirmationPage.Heading>
                <ConfirmationPage.Description style={styles.textSupporting}>{translate('walletPage.wiseOnboarding.moreInfoNeeded.subtitle')}</ConfirmationPage.Description>
            </ConfirmationPage.Content>
            <WiseSandboxTestToolCard bankAccountID={bankAccountID}>
                <Button
                    size={CONST.BUTTON_SIZE.SMALL}
                    sentryLabel={CONST.SENTRY_LABEL.WISE_MORE_INFO_NEEDED.SANDBOX_SKIP_HOSTED_PAGE}
                    onPress={() => simulateWiseOnboardingEvent(bankAccountID, CONST.WISE.SIMULATION_ONBOARDING_EVENT.SKIP_HOSTED_PAGE)}
                >
                    <Button.Text>{translate('walletPage.wiseOnboarding.sandbox.skipHostedPage')}</Button.Text>
                </Button>
                <Button
                    size={CONST.BUTTON_SIZE.SMALL}
                    sentryLabel={CONST.SENTRY_LABEL.WISE_MORE_INFO_NEEDED.SANDBOX_APPROVE}
                    onPress={() => simulateWiseOnboardingEvent(bankAccountID, CONST.WISE.SIMULATION_ONBOARDING_EVENT.APPROVE)}
                >
                    <Button.Text>{translate('common.approve')}</Button.Text>
                </Button>
            </WiseSandboxTestToolCard>
            <FixedFooter>
                {/* A read is not queued offline, so the link can only be fetched online */}
                <ConfirmationPage.PrimaryButton
                    text={translate('common.continue')}
                    isDisabled={isOffline}
                    isLoading={!!embeddedLink?.isLoading}
                    sentryLabel={CONST.SENTRY_LABEL.WISE_MORE_INFO_NEEDED.CONTINUE}
                    onPress={openEmbeddedFlow}
                />
            </FixedFooter>
        </ConfirmationPage>
    );
}

export default MoreInfoNeededContent;
