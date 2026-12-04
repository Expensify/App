/** The first step of the QuickBooks Online rules import, which explains how to export the rules file */
import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import RenderHTML from '@components/RenderHTML';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React from 'react';
import {View} from 'react-native';

type ImportQuickbooksOnlineRulesInstructionsPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.RULES_QUICKBOOKS_ONLINE_IMPORT>;

function ImportQuickbooksOnlineRulesInstructionsPage({route}: ImportQuickbooksOnlineRulesInstructionsPageProps) {
    const {policyID} = route.params;
    const {translate} = useLocalize();
    const styles = useThemeStyles();

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_RULES_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.RULES}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
        >
            <ScreenWrapper
                testID="ImportQuickbooksOnlineRulesInstructionsPage"
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldShowOfflineIndicatorInWideScreen
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('workspace.rules.quickbooksOnlineRulesImport.title')}
                    onBackButtonPress={() => Navigation.goBack(ROUTES.WORKSPACE_RULES.getRoute(policyID))}
                />
                <ScrollView contentContainerStyle={[styles.flexGrow1, styles.ph5, styles.pb5]}>
                    <Text
                        variant="textStrong"
                        style={styles.mb3}
                    >
                        {translate('workspace.rules.quickbooksOnlineRulesImport.instructionsTitle')}
                    </Text>
                    <View style={[styles.renderHTML, styles.mb5]}>
                        <RenderHTML html={translate('workspace.rules.quickbooksOnlineRulesImport.instructionsSteps')} />
                    </View>
                    <Text style={styles.textSupporting}>{translate('workspace.rules.quickbooksOnlineRulesImport.bankAccountNote')}</Text>
                </ScrollView>
                <FixedFooter addBottomSafeAreaPadding>
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.QUICKBOOKS_ONLINE_RULES_IMPORT_NEXT}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        size={CONST.BUTTON_SIZE.LARGE}
                        onPress={() => Navigation.navigate(ROUTES.RULES_QUICKBOOKS_ONLINE_IMPORT_UPLOAD.getRoute(policyID))}
                    >
                        <Button.KeyboardShortcut />
                        <Button.Text>{translate('common.next')}</Button.Text>
                    </Button>
                </FixedFooter>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default ImportQuickbooksOnlineRulesInstructionsPage;
