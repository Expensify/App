/**
 * Shown after an admin deactivates a member's Expensify Card, so they can issue the member a new card with the same details.
 */
import Button from '@components/Button';
import ConfirmationPage from '@components/ConfirmationPage';
import FixedFooter from '@components/FixedFooter';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearIssueNewCardFlow} from '@libs/actions/Card';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React from 'react';

type DynamicWorkspaceExpensifyCardDeactivatedPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DYNAMIC_EXPENSIFY_CARD_DEACTIVATED>;

function DynamicWorkspaceExpensifyCardDeactivatedPage({route}: DynamicWorkspaceExpensifyCardDeactivatedPageProps) {
    const {policyID} = route.params;
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['ExpensifyCardX']);
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.WORKSPACE_EXPENSIFY_CARD_DEACTIVATED.path);

    const closePage = () => {
        clearIssueNewCardFlow(policyID);
        Navigation.goBack(backPath);
    };

    const openIssueNewCardFlow = () => {
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_EXPENSIFY_CARD_ISSUE_NEW.path, backPath), {forceReplace: true});
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_EXPENSIFY_CARDS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.EXPENSIFY_CARD}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
        >
            <ScreenWrapper
                testID="DynamicWorkspaceExpensifyCardDeactivatedPage"
                enableEdgeToEdgeBottomSafeAreaPadding
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('workspace.card.deactivatedCard.title')}
                    onBackButtonPress={closePage}
                />
                <ConfirmationPage>
                    <ConfirmationPage.Content>
                        <ConfirmationPage.Illustration illustration={illustrations.ExpensifyCardX} />
                        <ConfirmationPage.Heading>{translate('workspace.card.deactivatedCard.heading')}</ConfirmationPage.Heading>
                        <ConfirmationPage.Description style={styles.textSupporting}>{translate('workspace.card.deactivatedCard.description')}</ConfirmationPage.Description>
                    </ConfirmationPage.Content>
                    <FixedFooter
                        style={[styles.flexRow, styles.gap3]}
                        addBottomSafeAreaPadding
                    >
                        <Button
                            size={CONST.BUTTON_SIZE.LARGE}
                            style={styles.flex1}
                            onPress={closePage}
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.DEACTIVATED_NOT_NOW}
                        >
                            <Button.Text>{translate('common.notNow')}</Button.Text>
                        </Button>
                        <Button
                            size={CONST.BUTTON_SIZE.LARGE}
                            variant={CONST.BUTTON_VARIANT.SUCCESS}
                            style={styles.flex1}
                            onPress={openIssueNewCardFlow}
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.EXPENSIFY_CARD.DEACTIVATED_ISSUE_NEW_CARD}
                        >
                            <Button.KeyboardShortcut />
                            <Button.Text>{translate('workspace.expensifyCard.issueNewCard')}</Button.Text>
                        </Button>
                    </FixedFooter>
                </ConfirmationPage>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default DynamicWorkspaceExpensifyCardDeactivatedPage;
