/**
 * What the Wise business onboarding shows in place of its later pages when the saved business page picks an industry that cannot be onboarded, pointing the admin to Concierge to ask for an exception.
 */
import ConfirmationPage from '@components/ConfirmationPage';
import FixedFooter from '@components/FixedFooter';

import useAndroidBackButtonHandler from '@hooks/useAndroidBackButtonHandler';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@navigation/Navigation';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';

type WiseUnsupportedIndustryContentProps = {
    /** Opens the page the industry is changed on, for Android's back button, which would otherwise leave the setup */
    onBack: () => void;
};

function WiseUnsupportedIndustryContent({onBack}: WiseUnsupportedIndustryContentProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const illustrations = useMemoizedLazyIllustrations(['MagnifyingGlassSpyNewspaper']);

    useAndroidBackButtonHandler(() => {
        onBack();
        return true;
    });

    return (
        <ConfirmationPage>
            <ConfirmationPage.Content style={styles.ph5}>
                <ConfirmationPage.Illustration illustration={illustrations.MagnifyingGlassSpyNewspaper} />
                <ConfirmationPage.Heading>{translate('walletPage.wiseOnboarding.unsupportedIndustry.heading')}</ConfirmationPage.Heading>
                <ConfirmationPage.Description style={styles.textSupporting}>{translate('walletPage.wiseOnboarding.unsupportedIndustry.description')}</ConfirmationPage.Description>
            </ConfirmationPage.Content>
            <FixedFooter>
                <ConfirmationPage.PrimaryButton
                    text={translate('walletPage.wiseOnboarding.inReview.chatWithConcierge')}
                    sentryLabel={CONST.SENTRY_LABEL.WISE_ONBOARDING_UNSUPPORTED_INDUSTRY.CHAT_WITH_CONCIERGE}
                    onPress={() => Navigation.navigate(ROUTES.CONCIERGE)}
                />
            </FixedFooter>
        </ConfirmationPage>
    );
}

export default WiseUnsupportedIndustryContent;
