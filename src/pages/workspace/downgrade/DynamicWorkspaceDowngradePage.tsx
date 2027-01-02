import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import RenderHTML from '@components/RenderHTML';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';

import useCardFeeds from '@hooks/useCardFeeds';
import useConfirmModal from '@hooks/useConfirmModal';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useThemeStyles from '@hooks/useThemeStyles';

import {getCompanyFeeds} from '@libs/CardUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {arePolicyRulesEnabled, canModifyPlan, isCollectPolicy} from '@libs/PolicyUtils';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';

import {downgradeToTeam} from '@src/libs/actions/Policy/Policy';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import {ownerPoliciesSelector} from '@src/selectors/Policy';
import type {Policy} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import DowngradeConfirmation from './DowngradeConfirmation';
import DowngradeIntro from './DowngradeIntro';

type DynamicWorkspaceDowngradePageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_DOWNGRADE>;

function DynamicWorkspaceDowngradePage({route}: DynamicWorkspaceDowngradePageProps) {
    const styles = useThemeStyles();
    const policyID = route.params?.policyID;
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.WORKSPACE_DOWNGRADE.path);
    const {accountID} = useCurrentUserPersonalDetails();
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const ownerPoliciesSelectorWithAccountID = (policies: OnyxCollection<Policy>) => ownerPoliciesSelector(policies, accountID);
    const [ownerPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: ownerPoliciesSelectorWithAccountID,
    });
    const [cardFeeds] = useCardFeeds(policyID);
    const companyFeeds = getCompanyFeeds(cardFeeds);
    const {showConfirmModal, closeModal} = useConfirmModal();
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();

    const canPerformDowngrade = () => canModifyPlan(ownerPolicies, policy);
    const isDowngraded = isCollectPolicy(policy);

    const dismissModalAndNavigate = (targetPolicyID: string) => {
        Navigation.dismissModal({waitForTransition: true});
        Navigation.isNavigationReady().then(() => {
            Navigation.navigate(ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(targetPolicyID));
            Navigation.navigate(ROUTES.WORKSPACE_COMPANY_CARDS_SELECT_FEED.getRoute(targetPolicyID));
        });
    };

    const onMoveToCompanyCardFeeds = () => {
        if (!policyID) {
            return;
        }
        closeModal();
        dismissModalAndNavigate(policyID);
    };

    const onDowngradeToTeam = async () => {
        if (!canPerformDowngrade() || !policy || !policyID) {
            return;
        }
        if (Object.keys(companyFeeds).length > 1) {
            const result = await showConfirmModal({
                title: translate('workspace.moreFeatures.companyCards.downgradeTitle'),
                prompt: (
                    <View style={styles.flexRow}>
                        <RenderHTML
                            html={translate('workspace.moreFeatures.companyCards.downgradeSubTitle')}
                            onLinkPress={onMoveToCompanyCardFeeds}
                        />
                    </View>
                ),
                confirmText: translate('common.buttonConfirm'),
                shouldShowCancelButton: false,
            });
            if (result.action !== ModalActions.CONFIRM) {
                return;
            }
            Navigation.dismissModal();
            return;
        }
        const policyCategories = await Onyx.get(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
        downgradeToTeam(policy.id, policy.type, policy.isAttendeeTrackingEnabled, arePolicyRulesEnabled(policy, policyCategories), getReviewWorkspaceSettingsTaskCompletion());
    };

    if (!canPerformDowngrade()) {
        return <NotFoundPage />;
    }

    return (
        <ScreenWrapper
            shouldShowOfflineIndicator
            testID="DynamicWorkspaceDowngradePage"
            offlineIndicatorStyle={styles.mtAuto}
            shouldShowOfflineIndicatorInWideScreen
        >
            <HeaderWithBackButtonAndTitle
                title={translate('common.downgradeWorkspace')}
                onBackButtonPress={() => {
                    if (isDowngraded) {
                        Navigation.dismissModal();
                    } else {
                        Navigation.goBack(backPath);
                    }
                }}
            />
            <ScrollView contentContainerStyle={styles.flexGrow1}>
                {isDowngraded && !!policyID && (
                    <DowngradeConfirmation
                        onConfirmDowngrade={() => {
                            Navigation.dismissModal();
                        }}
                        policyID={policyID}
                    />
                )}
                {!isDowngraded && (
                    <DowngradeIntro
                        policyID={policyID}
                        onDowngrade={onDowngradeToTeam}
                        buttonDisabled={isOffline}
                        loading={policy?.isPendingDowngrade}
                        backTo={backPath}
                    />
                )}
            </ScrollView>
        </ScreenWrapper>
    );
}

export default DynamicWorkspaceDowngradePage;
