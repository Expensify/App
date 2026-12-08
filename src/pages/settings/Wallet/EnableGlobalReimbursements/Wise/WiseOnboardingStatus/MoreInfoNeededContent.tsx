/**
 * The status page content while Wise needs details only its own hosted form can collect.
 */
import ConfirmationPage from '@components/ConfirmationPage';
import FixedFooter from '@components/FixedFooter';

import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';

import useOpenWiseKYCReview from './useOpenWiseKYCReview';

type MoreInfoNeededContentProps = {
    bankAccountID: number;
};

function MoreInfoNeededContent({bankAccountID}: MoreInfoNeededContentProps) {
    const {errors, isLoading, isOffline, openKYCReview} = useOpenWiseKYCReview(bankAccountID);
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['UserShield']);

    return (
        <ConfirmationPage>
            <ConfirmationPage.Content requestErrors={errors}>
                <ConfirmationPage.Illustration illustration={illustrations.UserShield} />
                <ConfirmationPage.Heading>{translate('walletPage.wiseOnboarding.moreInfoNeeded.title')}</ConfirmationPage.Heading>
                <ConfirmationPage.Description style={styles.textSupporting}>{translate('walletPage.wiseOnboarding.moreInfoNeeded.subtitle')}</ConfirmationPage.Description>
            </ConfirmationPage.Content>
            <FixedFooter>
                {/* A read is not queued offline, so the link can only be fetched online */}
                <ConfirmationPage.PrimaryButton
                    text={translate('common.continue')}
                    isDisabled={isOffline}
                    isLoading={isLoading}
                    sentryLabel={CONST.SENTRY_LABEL.WISE_MORE_INFO_NEEDED.CONTINUE}
                    onPress={openKYCReview}
                />
            </FixedFooter>
        </ConfirmationPage>
    );
}

export default MoreInfoNeededContent;
