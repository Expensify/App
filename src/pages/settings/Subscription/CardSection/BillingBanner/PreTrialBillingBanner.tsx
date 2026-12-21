import RenderHTML from '@components/RenderHTML';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import useThemeStyles from '@hooks/useThemeStyles';

import {navigateToConciergeChat} from '@libs/actions/Report';
import Navigation from '@libs/Navigation/Navigation';
import {getChatUsedForOnboarding} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import {hasCompletedGuidedSetupFlowSelector} from '@selectors/Onboarding';
import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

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

    const navigateToChat = async () => {
        // The onboarding chat is only needed on press, so read the reports once here instead of subscribing to every report.
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces getChatUsedForOnboarding's module-level Onyx.connect read, which never read a Search snapshot
        const reports = await Onyx.get(ONYXKEYS.COLLECTION.REPORT);
        const reportUsedForOnboarding = getChatUsedForOnboarding(onboarding, conciergeReportID, reports);

        if (!reportUsedForOnboarding) {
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

        Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(reportUsedForOnboarding.reportID));
    };

    return (
        <BillingBanner
            title={translate('subscription.billingBanner.preTrial.title')}
            subtitle={
                <View style={styles.renderHTML}>
                    <RenderHTML
                        html={translate('subscription.billingBanner.preTrial.subtitle')}
                        onLinkPress={() => {
                            navigateToChat();
                        }}
                    />
                </View>
            }
            icon={illustrations.TreasureChest}
        />
    );
}

export default PreTrialBillingBanner;
