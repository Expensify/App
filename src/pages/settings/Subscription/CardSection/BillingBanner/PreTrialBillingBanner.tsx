import RenderHTML from '@components/RenderHTML';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import useThemeStyles from '@hooks/useThemeStyles';

import {navigateToConciergeChat} from '@libs/actions/Report';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import {hasCompletedGuidedSetupFlowSelector} from '@selectors/Onboarding';
import React from 'react';
import {View} from 'react-native';

import BillingBanner from './BillingBanner';

function PreTrialBillingBanner() {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['TreasureChest']);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [onboarding] = useOnyx(ONYXKEYS.NVP_ONBOARDING);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [conciergePersonalDetails] = usePersonalDetailsByIDs([CONST.ACCOUNT_ID.CONCIERGE]);
    const isSelfTourViewed = onboarding?.selfTourViewed;
    const hasCompletedGuidedSetupFlow = hasCompletedGuidedSetupFlowSelector(onboarding);
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    // The onboarding chat is the one saved in the onboarding NVP, or the Concierge chat when there is none
    const onboardingChatReportID = onboarding?.chatReportID ?? conciergeReportID;
    const [onboardingChatReportIDInOnyx] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(onboardingChatReportID)}`, {selector: (report) => report?.reportID});

    const navigateToChat = () => {
        if (!onboardingChatReportIDInOnyx) {
            navigateToConciergeChat({
                conciergeReportID,
                introSelected,
                currentUserAccountID,
                isSelfTourViewed,
                hasCompletedGuidedSetupFlow,
                conciergePersonalDetails,
                shouldDismissModal: false,
                delegateAccountID,
            });
            return;
        }

        Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(onboardingChatReportIDInOnyx));
    };

    return (
        <BillingBanner
            title={translate('subscription.billingBanner.preTrial.title')}
            subtitle={
                <View style={styles.renderHTML}>
                    <RenderHTML
                        html={translate('subscription.billingBanner.preTrial.subtitle')}
                        onLinkPress={navigateToChat}
                    />
                </View>
            }
            icon={illustrations.TreasureChest}
        />
    );
}

export default PreTrialBillingBanner;
