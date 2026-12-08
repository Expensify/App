/**
 * The status page content once Wise's hosted KYC form ended in an error on Wise's side, offering a new session of the form.
 */
import ConfirmationPage from '@components/ConfirmationPage';
import FixedFooter from '@components/FixedFooter';

import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';

import useOpenWiseKYCReview from './useOpenWiseKYCReview';

type KYCReviewErrorContentProps = {
    bankAccountID: number;
};

function KYCReviewErrorContent({bankAccountID}: KYCReviewErrorContentProps) {
    const {errors, isLoading, isOffline, openKYCReview} = useOpenWiseKYCReview(bankAccountID);
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['BrokenCompanyCardBankConnection']);

    return (
        <ConfirmationPage>
            <ConfirmationPage.Content requestErrors={errors}>
                <ConfirmationPage.Illustration
                    illustration={illustrations.BrokenCompanyCardBankConnection}
                    illustrationStyle={styles.errorStateCardIllustration}
                />
                <ConfirmationPage.Heading>{translate('walletPage.wiseOnboarding.kycReviewError.title')}</ConfirmationPage.Heading>
                <ConfirmationPage.Description style={styles.textSupporting}>{translate('walletPage.wiseOnboarding.kycReviewError.description')}</ConfirmationPage.Description>
            </ConfirmationPage.Content>
            <FixedFooter>
                {/* A read is not queued offline, so the link can only be fetched online */}
                <ConfirmationPage.PrimaryButton
                    text={translate('common.tryAgain')}
                    isDisabled={isOffline}
                    isLoading={isLoading}
                    sentryLabel={CONST.SENTRY_LABEL.WISE_KYC_REVIEW_ERROR.TRY_AGAIN}
                    onPress={openKYCReview}
                />
            </FixedFooter>
        </ConfirmationPage>
    );
}

export default KYCReviewErrorContent;
