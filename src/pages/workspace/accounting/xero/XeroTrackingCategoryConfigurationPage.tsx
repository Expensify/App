import Accordion from '@components/Accordion';
import ConnectionLayout from '@components/ConnectionLayout';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import MenuItemSectionRoot from '@components/MenuItem/presets/MenuItemSectionRoot';
import OfflineWithFeedback from '@components/OfflineWithFeedback';

import useAccordionAnimation from '@hooks/useAccordionAnimation';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {getTrackingCategories, updateXeroImportTrackingCategories} from '@libs/actions/connections/Xero';
import {getDecodedCategoryName} from '@libs/CategoryUtils';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {areSettingsInErrorFields, settingsPendingAction} from '@libs/PolicyUtils';
import StringUtils from '@libs/StringUtils';

import type {WithPolicyProps} from '@pages/workspace/withPolicy';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import {clearXeroErrorField} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ROUTES from '@src/ROUTES';
import type {XeroTrackingCategory} from '@src/types/onyx/Policy';

import React from 'react';
import {View} from 'react-native';

function XeroTrackingCategoryConfigurationPage({policy}: WithPolicyProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const policyID = policy?.id ?? CONST.DEFAULT_NUMBER_ID.toString();
    const xeroConfig = policy?.connections?.xero?.config;
    const isSwitchOn = !!xeroConfig?.importTrackingCategories;

    const {isAccordionExpanded, shouldAnimateAccordionSection} = useAccordionAnimation(!!xeroConfig?.importTrackingCategories);

    const trackingCategories = getTrackingCategories(policy);
    const menuItems = trackingCategories.map(
        (
            category: XeroTrackingCategory & {
                value: string;
            },
        ) => {
            const decodedCategoryName = getDecodedCategoryName(category.name);
            // The option comes from the saved mapping, so it may have no text; show the path then, as translate() does in production
            const optionPath = `workspace.xero.trackingCategoriesOptions.${!StringUtils.isEmptyString(category.value) ? category.value.toUpperCase() : CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.DEFAULT}`;
            return {
                id: category.id,
                description: translate('workspace.xero.mapTrackingCategoryTo', decodedCategoryName),
                onPress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_XERO_TRACKING_CATEGORIES_MAP.getRoute(policyID, category.id, category.name)),
                title: IntlStore.hasTranslation(optionPath) ? translate(optionPath) : optionPath,
            };
        },
    );

    return (
        <ConnectionLayout
            displayName="XeroTrackingCategoryConfigurationPage"
            headerTitle="workspace.xero.trackingCategories"
            title="workspace.xero.trackingCategoriesDescription"
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={[styles.pb2, styles.ph5]}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.XERO}
        >
            <ToggleSettingOptionRow
                title={translate('workspace.accounting.import')}
                switchAccessibilityLabel={translate('workspace.xero.trackingCategories')}
                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.XERO.IMPORT_TRACKING_CATEGORIES_SWITCH}
                isActive={isSwitchOn}
                wrapperStyle={styles.mv3}
                onToggle={() => updateXeroImportTrackingCategories(policyID, !xeroConfig?.importTrackingCategories, xeroConfig?.importTrackingCategories)}
                pendingAction={settingsPendingAction([CONST.XERO_CONFIG.IMPORT_TRACKING_CATEGORIES], xeroConfig?.pendingFields)}
                errors={getLatestErrorField(xeroConfig ?? {}, CONST.XERO_CONFIG.IMPORT_TRACKING_CATEGORIES)}
                onCloseError={() => clearXeroErrorField(policyID, CONST.XERO_CONFIG.IMPORT_TRACKING_CATEGORIES)}
            />
            <Accordion
                isExpanded={isAccordionExpanded}
                isToggleTriggered={shouldAnimateAccordionSection}
            >
                <View>
                    {menuItems.map((menuItem) => (
                        <OfflineWithFeedback
                            key={menuItem.id}
                            pendingAction={settingsPendingAction([`${CONST.XERO_CONFIG.TRACKING_CATEGORY_PREFIX}${menuItem.id}`], xeroConfig?.pendingFields)}
                        >
                            <MenuItemSectionRoot
                                onPress={menuItem.onPress}
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.XERO.TRACKING_CATEGORY_ROW}
                            >
                                <MenuItemField.Row
                                    name={menuItem.description}
                                    value={menuItem.title}
                                >
                                    {areSettingsInErrorFields([`${CONST.XERO_CONFIG.TRACKING_CATEGORY_PREFIX}${menuItem.id}`], xeroConfig?.errorFields) && (
                                        <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                                    )}
                                    <MenuItem.Chevron />
                                </MenuItemField.Row>
                            </MenuItemSectionRoot>
                        </OfflineWithFeedback>
                    ))}
                </View>
            </Accordion>
        </ConnectionLayout>
    );
}

export default withPolicyConnections(XeroTrackingCategoryConfigurationPage);
