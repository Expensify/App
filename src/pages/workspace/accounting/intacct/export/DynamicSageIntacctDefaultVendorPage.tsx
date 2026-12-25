import BlockingView from '@components/BlockingViews/BlockingView';
import type {SelectorType} from '@components/SelectionScreen';
import SelectionScreen from '@components/SelectionScreen';
import Text from '@components/Text';

import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import usePolicy from '@hooks/usePolicy';
import useSelectionListSearch from '@hooks/useSelectionListSearch';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearSageIntacctErrorField} from '@libs/actions/Policy/Policy';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import {getSageIntacctNonReimbursableActiveDefaultVendor, getSageIntacctVendors, settingsPendingAction} from '@libs/PolicyUtils';

import type {SettingsNavigatorParamList} from '@navigation/types';

import variables from '@styles/variables';

import {updateSageIntacctDefaultVendor} from '@userActions/connections/SageIntacct';

import CONST from '@src/CONST';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {Connections} from '@src/types/onyx/Policy';

import {useRoute} from '@react-navigation/native';
import React from 'react';
import {View} from 'react-native';

// Sage Intacct's default-vendor fields hold a raw vendor ID; sending this empty string clears the default.
const CLEAR_DEFAULT_VENDOR = '';

function DynamicSageIntacctDefaultVendorPage() {
    const styles = useThemeStyles();
    const {translate, localeCompare} = useLocalize();

    const route = useRoute<PlatformStackRouteProp<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_SAGE_INTACCT_DEFAULT_VENDOR>>();
    const policyID = route.params.policyID;
    const policy = usePolicy(policyID);
    const {config} = policy?.connections?.intacct ?? {};
    const {export: exportConfig} = policy?.connections?.intacct?.config ?? {};
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.POLICY_ACCOUNTING_SAGE_INTACCT_DEFAULT_VENDOR.path);
    const illustrations = useMemoizedLazyIllustrations(['Telescope']);

    const reimbursableMode =
        route.params.reimbursable ?? (backPath.includes('/reimbursable') ? CONST.SAGE_INTACCT_CONFIG.REIMBURSABLE : CONST.SAGE_INTACCT_CONFIG.NON_REIMBURSABLE.toLowerCase());
    const isReimbursable = reimbursableMode === CONST.SAGE_INTACCT_CONFIG.REIMBURSABLE;
    const defaultVendor = isReimbursable ? exportConfig?.reimbursableExpenseReportDefaultVendor : getSageIntacctNonReimbursableActiveDefaultVendor(policy);
    const nonReimbursableSettingName =
        exportConfig?.nonReimbursable === CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE
            ? CONST.SAGE_INTACCT_CONFIG.NON_REIMBURSABLE_CREDIT_CARD_VENDOR
            : CONST.SAGE_INTACCT_CONFIG.NON_REIMBURSABLE_VENDOR;
    const settingName: keyof Connections['intacct']['config']['export'] = isReimbursable ? CONST.SAGE_INTACCT_CONFIG.REIMBURSABLE_VENDOR : nonReimbursableSettingName;
    const goBack = () => {
        Navigation.goBack(backPath);
    };

    // Only the non-reimbursable credit-card-charge path treats a blank vendor as a valid state (falls back to "Credit Card Misc"), so we only offer a "None" row on that setting.
    const canClear = settingName === CONST.SAGE_INTACCT_CONFIG.NON_REIMBURSABLE_CREDIT_CARD_VENDOR;

    const vendorOptions: SelectorType[] = getSageIntacctVendors(policy, defaultVendor, localeCompare);
    const clearOption: SelectorType = {
        value: CLEAR_DEFAULT_VENDOR,
        text: translate('common.none'),
        keyForList: CLEAR_DEFAULT_VENDOR,
        isSelected: !defaultVendor,
    };
    const shouldShowClearOption = canClear && (!!defaultVendor || vendorOptions.length > 0);
    const vendorSelectorOptions: SelectorType[] = shouldShowClearOption ? [clearOption, ...vendorOptions] : vendorOptions;
    const {filteredData, textInputOptions} = useSelectionListSearch(vendorSelectorOptions, translate('common.noResultsFound'), true);

    const listHeaderComponent = (
        <View style={[styles.pb2, styles.ph5]}>
            <Text style={[styles.pb5, styles.textNormal]}>
                {isReimbursable ? translate('workspace.sageIntacct.defaultVendorDescription', true) : translate('workspace.accounting.defaultVendorSelectHeader')}
            </Text>
        </View>
    );

    const updateDefaultVendor = ({value}: SelectorType) => {
        const isAlreadySelected = value === defaultVendor || (!value && !defaultVendor);
        if (isAlreadySelected) {
            return false;
        }
        updateSageIntacctDefaultVendor(policyID, settingName, value, defaultVendor);
        goBack();
    };

    const listEmptyContent = (
        <BlockingView
            icon={illustrations.Telescope}
            iconWidth={variables.emptyListIconWidth}
            iconHeight={variables.emptyListIconHeight}
            title={translate('workspace.sageIntacct.noAccountsFound')}
            subtitle={translate('workspace.sageIntacct.noAccountsFoundDescription')}
            containerStyle={styles.pb10}
        />
    );

    const draft = useAccountingSelectionDraft(filteredData, updateDefaultVendor, vendorSelectorOptions);

    return (
        <SelectionScreen
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            displayName="SageIntacctDefaultVendorPage"
            data={draft.data}
            textInputOptions={textInputOptions}
            onSelectRow={draft.selectRow}
            confirmButtonOptions={draft.confirmButtonOptions}
            initiallyFocusedOptionKey={vendorSelectorOptions.find((mode) => mode.isSelected)?.keyForList}
            headerContent={listHeaderComponent}
            onBackButtonPress={goBack}
            title="workspace.sageIntacct.defaultVendor"
            listEmptyContent={listEmptyContent}
            shouldShowListEmptyContent={!textInputOptions.value}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT}
            pendingAction={settingsPendingAction([settingName], config?.pendingFields)}
            errors={getLatestErrorField(config, settingName)}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={() => clearSageIntacctErrorField(policyID, settingName)}
        />
    );
}

export default DynamicSageIntacctDefaultVendorPage;
