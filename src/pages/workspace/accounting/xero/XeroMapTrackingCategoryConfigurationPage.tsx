import SelectionScreen from '@components/SelectionScreen';
import Text from '@components/Text';

import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {updateXeroMappings} from '@libs/actions/connections/Xero';
import {clearXeroErrorField, enablePolicyReportFields} from '@libs/actions/Policy/Policy';
import {getDecodedCategoryName} from '@libs/CategoryUtils';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {isControlPolicy, settingsPendingAction} from '@libs/PolicyUtils';

import type {SettingsNavigatorParamList} from '@navigation/types';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React from 'react';
import {View} from 'react-native';

type XeroMapTrackingCategoryConfigurationPageProps = WithPolicyConnectionsProps &
    PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.XERO_MAP_TRACKING_CATEGORY>;

function XeroMapTrackingCategoryConfigurationPage({policy, route}: XeroMapTrackingCategoryConfigurationPageProps) {
    const {translate} = useLocalize();
    const params = route.params;
    const styles = useThemeStyles();
    const categoryId = params?.categoryId ?? '';
    // Navigation already decodes route params, so decoding the name again would crash on names like `100% Billable`
    const categoryName = params?.categoryName ?? '';
    const decodedCategoryName = getDecodedCategoryName(categoryName);
    const policyID = policy?.id;
    const {config} = policy?.connections?.xero ?? {};
    const {trackingCategories} = policy?.connections?.xero?.data ?? {};
    const {mappings} = policy?.connections?.xero?.config ?? {};

    const currentTrackingCategory = trackingCategories?.find((category) => category.id === categoryId);
    const currentTrackingCategoryValue = currentTrackingCategory ? (mappings?.[`${CONST.XERO_CONFIG.TRACKING_CATEGORY_PREFIX}${currentTrackingCategory.id}`] ?? '') : '';
    const reportFieldTrackingCategories = Object.entries(mappings ?? {}).filter(
        ([key, value]) => key.startsWith(CONST.XERO_CONFIG.TRACKING_CATEGORY_PREFIX) && value === CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.REPORT_FIELD,
    );

    const optionsList = Object.values(CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS).map((option) => ({
        value: option,
        text: translate(`workspace.xero.trackingCategoriesOptions.${option}`),
        keyForList: option,
        isSelected: option === currentTrackingCategoryValue,
    }));

    const listHeaderComponent = (
        <View style={[styles.pb2, styles.ph5]}>
            <Text style={[styles.pb5, styles.textNormal]}>{translate('workspace.xero.mapTrackingCategoryToDescription', decodedCategoryName)}</Text>
        </View>
    );

    const updateMapping = (option: {value: string}) => {
        if (option.value !== currentTrackingCategoryValue) {
            if (option.value === CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.REPORT_FIELD && !isControlPolicy(policy)) {
                const backToRoute = ROUTES.WORKSPACE_UPGRADE.getRoute(
                    policyID,
                    `${CONST.REPORT_FIELDS_FEATURE.xero.mapping}`,
                    ROUTES.POLICY_ACCOUNTING_XERO_TRACKING_CATEGORIES.getRoute(policyID),
                );
                Navigation.navigate(`${backToRoute}&categoryId=${categoryId}`);
                return false;
            }
            if (!policyID) {
                return false;
            }
            updateXeroMappings(
                policyID,
                categoryId ? {[`${CONST.XERO_CONFIG.TRACKING_CATEGORY_PREFIX}${categoryId}`]: option.value} : {},
                categoryId ? {[`${CONST.XERO_CONFIG.TRACKING_CATEGORY_PREFIX}${categoryId}`]: currentTrackingCategoryValue} : {},
            );
            if (!reportFieldTrackingCategories.length && option.value === CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.REPORT_FIELD) {
                enablePolicyReportFields(policyID, true);
            }
            if (reportFieldTrackingCategories.length === 1 && currentTrackingCategoryValue === CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.REPORT_FIELD) {
                enablePolicyReportFields(policyID, false);
            }
        }
        Navigation.goBack(ROUTES.POLICY_ACCOUNTING_XERO_TRACKING_CATEGORIES.getRoute(policyID));
    };

    const draft = useAccountingSelectionDraft(optionsList, updateMapping);

    return (
        <SelectionScreen
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            displayName="XeroMapTrackingCategoryConfigurationPage"
            data={draft.data}
            onSelectRow={draft.selectRow}
            confirmButtonOptions={draft.confirmButtonOptions}
            initiallyFocusedOptionKey={optionsList.find((option) => option.isSelected)?.keyForList}
            headerContent={listHeaderComponent}
            onBackButtonPress={() => Navigation.goBack(ROUTES.POLICY_ACCOUNTING_XERO_TRACKING_CATEGORIES.getRoute(policyID))}
            headerTitleAlreadyTranslated={translate('workspace.xero.mapTrackingCategoryTo', categoryName)}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.XERO}
            pendingAction={settingsPendingAction([`${CONST.XERO_CONFIG.TRACKING_CATEGORY_PREFIX}${categoryId}`], config?.pendingFields)}
            errors={getLatestErrorField(config ?? {}, `${CONST.XERO_CONFIG.TRACKING_CATEGORY_PREFIX}${categoryId}`)}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={() => clearXeroErrorField(policyID, `${CONST.XERO_CONFIG.TRACKING_CATEGORY_PREFIX}${categoryId}`)}
        />
    );
}

export default withPolicyConnections(XeroMapTrackingCategoryConfigurationPage);
