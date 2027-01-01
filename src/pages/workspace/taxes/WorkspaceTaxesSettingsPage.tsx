import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import withPolicyAndFullscreenLoading from '@pages/workspace/withPolicyAndFullscreenLoading';
import type {WithPolicyAndFullscreenLoadingProps} from '@pages/workspace/withPolicyAndFullscreenLoading';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React from 'react';
import {View} from 'react-native';

type WorkspaceTaxesSettingsPageProps = WithPolicyAndFullscreenLoadingProps & PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.TAXES_SETTINGS>;

function WorkspaceTaxesSettingsPage({
    route: {
        params: {policyID},
    },
    policy,
}: WorkspaceTaxesSettingsPageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    const menuItems = [
        {
            title: policy?.taxRates?.name,
            description: translate('workspace.taxes.customTaxName'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.TAXES.SETTINGS_ROW.CUSTOM_TAX_NAME,
            linkRoute: ROUTES.WORKSPACE_TAXES_SETTINGS_CUSTOM_TAX_NAME.getRoute(policyID),
            action: () => Navigation.navigate(ROUTES.WORKSPACE_TAXES_SETTINGS_CUSTOM_TAX_NAME.getRoute(policyID)),
            pendingAction: policy?.taxRates?.pendingFields?.name,
        },
        {
            title: policy?.taxRates?.taxes?.[policy?.taxRates?.defaultExternalID]?.name,
            description: translate('workspace.taxes.workspaceDefault'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.TAXES.SETTINGS_ROW.WORKSPACE_DEFAULT,
            linkRoute: ROUTES.WORKSPACE_TAXES_SETTINGS_WORKSPACE_CURRENCY_DEFAULT.getRoute(policyID),
            action: () => Navigation.navigate(ROUTES.WORKSPACE_TAXES_SETTINGS_WORKSPACE_CURRENCY_DEFAULT.getRoute(policyID)),
            pendingAction: policy?.taxRates?.pendingFields?.defaultExternalID,
        },
        {
            title: policy?.taxRates?.taxes?.[policy?.taxRates?.foreignTaxDefault]?.name,
            description: translate('workspace.taxes.foreignDefault'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.TAXES.SETTINGS_ROW.FOREIGN_DEFAULT,
            linkRoute: ROUTES.WORKSPACE_TAXES_SETTINGS_FOREIGN_CURRENCY_DEFAULT.getRoute(policyID),
            action: () => Navigation.navigate(ROUTES.WORKSPACE_TAXES_SETTINGS_FOREIGN_CURRENCY_DEFAULT.getRoute(policyID)),
            pendingAction: policy?.taxRates?.pendingFields?.foreignTaxDefault,
        },
    ];

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_TAXES_ENABLED}
        >
            <ScreenWrapper
                testID="WorkspaceTaxesSettingsPage"
                style={styles.defaultModalContainer}
                enableEdgeToEdgeBottomSafeAreaPadding
            >
                <HeaderWithBackButtonAndTitle title={translate('common.settings')} />
                <ScrollView
                    contentContainerStyle={styles.flexGrow1}
                    addBottomSafeAreaPadding
                >
                    <View style={styles.flex1}>
                        {menuItems.map((item) => (
                            <OfflineWithFeedback
                                key={item.description}
                                pendingAction={item.pendingAction}
                            >
                                <MenuItemField
                                    sentryLabel={item.sentryLabel}
                                    value={item.title}
                                    name={item.description}
                                    onPress={item.action}
                                    linkRoute={item.linkRoute}
                                />
                            </OfflineWithFeedback>
                        ))}
                    </View>
                </ScrollView>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default withPolicyAndFullscreenLoading(WorkspaceTaxesSettingsPage);
