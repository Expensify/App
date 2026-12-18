/**
 * The status page content once Wise's hosted KYC form ended in an error on Wise's side, offering a new session of the form.
 */
import ConfirmationPage from '@components/ConfirmationPage';
import FixedFooter from '@components/FixedFooter';

import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';
import useWiseEmbeddedFlow from '@hooks/useWiseEmbeddedFlow';

import {getWiseKYCReviewEmbeddedLink} from '@userActions/Wise';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';

type KYCReviewErrorContentProps = {
    bankAccountID: number;

    /** The status page's own path, where Wise sends the user when its form ends and which the form's mobile screen opens over */
    statusPath: string;
};

function KYCReviewErrorContent({bankAccountID, statusPath}: KYCReviewErrorContentProps) {
    const {embeddedLink, isOffline, openEmbeddedFlow} = useWiseEmbeddedFlow(ONYXKEYS.RAM_ONLY_WISE_KYC_REVIEW_EMBEDDED_LINK, bankAccountID, statusPath, (redirectURL) =>
        getWiseKYCReviewEmbeddedLink(bankAccountID, redirectURL),
    );
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['BrokenCompanyCardBankConnection']);

    return (
        <ConfirmationPage>
            <ConfirmationPage.Content requestErrors={embeddedLink?.errors}>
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
                    isLoading={!!embeddedLink?.isLoading}
                    sentryLabel={CONST.SENTRY_LABEL.WISE_KYC_REVIEW_ERROR.TRY_AGAIN}
                    onPress={openEmbeddedFlow}
                />
            </FixedFooter>
        </ConfirmationPage>
    );
}

export default KYCReviewErrorContent;
