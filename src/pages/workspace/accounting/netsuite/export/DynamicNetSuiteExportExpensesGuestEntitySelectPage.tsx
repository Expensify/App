import BlockingView from '@components/BlockingViews/BlockingView';
import type {SelectorType} from '@components/SelectionScreen';
import SelectionScreen from '@components/SelectionScreen';

import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useSelectionListSearch from '@hooks/useSelectionListSearch';
import useThemeStyles from '@hooks/useThemeStyles';

import {updateNetSuiteGuestExportPoolEmployee, updateNetSuiteGuestExportPoolVendor} from '@libs/actions/connections/NetSuiteCommands';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {getNetSuiteEmployeeOptions, getNetSuiteVendorOptions} from '@libs/NetSuiteUtils';
import {settingsPendingAction} from '@libs/PolicyUtils';

import {getGuestReportExportSettingName, isGuestVendorExport, shouldHideGuestReportExportEntity} from '@pages/workspace/accounting/netsuite/utils';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import variables from '@styles/variables';

import {clearNetSuiteErrorField} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import {useRoute} from '@react-navigation/native';
import React from 'react';

function DynamicNetSuiteExportExpensesGuestEntitySelectPage({policy}: WithPolicyConnectionsProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    const policyID = policy?.id;
    const illustrations = useMemoizedLazyIllustrations(['Telescope']);

    const route = useRoute<PlatformStackRouteProp<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_NETSUITE_EXPORT_EXPENSES_GUEST_ENTITY_SELECT>>();
    const params = route.params;
    const isReimbursable = params.expenseType === CONST.NETSUITE_EXPENSE_TYPE.REIMBURSABLE;
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.POLICY_ACCOUNTING_NETSUITE_EXPORT_EXPENSES_GUEST_ENTITY_SELECT.path);

    const config = policy?.connections?.netsuite?.options.config;
    const isVendor = isGuestVendorExport(isReimbursable, config);
    const settingName = getGuestReportExportSettingName(isReimbursable, config);
    const selectedID = isVendor ? (config?.guestExportPoolVendor ?? undefined) : (config?.guestExportPoolEmployee ?? undefined);

    const entityOptions: SelectorType[] = isVendor ? getNetSuiteVendorOptions(policy ?? undefined, selectedID) : getNetSuiteEmployeeOptions(policy ?? undefined, selectedID);

    const matchEmailOption: SelectorType = {
        value: '',
        text: translate('workspace.netsuite.matchEmail'),
        keyForList: '',
        isSelected: !selectedID,
    };
    const options: SelectorType[] = !!selectedID || entityOptions.length > 0 ? [matchEmailOption, ...entityOptions] : entityOptions;
    const {filteredData, textInputOptions} = useSelectionListSearch(options, translate('common.noResultsFound'), true);
    const initiallyFocusedOptionKey = options.find((option) => option.isSelected)?.keyForList;

    const goBack = () => {
        Navigation.goBack(backPath);
    };

    const updateGuestEntity = ({value}: SelectorType) => {
        const isAlreadySelected = value === selectedID || (!value && !selectedID);
        if (isAlreadySelected) {
            goBack();
            return;
        }
        if (policyID) {
            if (isVendor) {
                updateNetSuiteGuestExportPoolVendor(policyID, value, selectedID);
            } else {
                updateNetSuiteGuestExportPoolEmployee(policyID, value, selectedID);
            }
        }
        goBack();
    };

    const listEmptyContent = (
        <BlockingView
            icon={illustrations.Telescope}
            iconWidth={variables.emptyListIconWidth}
            iconHeight={variables.emptyListIconHeight}
            title={translate(isVendor ? 'workspace.common.noVendorsFound' : 'workspace.netsuite.noEmployeesFound')}
            subtitle={translate(isVendor ? 'workspace.netsuite.noVendorsFoundDescription' : 'workspace.netsuite.noEmployeesFoundDescription')}
            containerStyle={styles.pb10}
        />
    );

    const draft = useAccountingSelectionDraft(filteredData, updateGuestEntity, options);

    return (
        <SelectionScreen
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            displayName="DynamicNetSuiteExportExpensesGuestEntitySelectPage"
            data={draft.data}
            textInputOptions={textInputOptions}
            onSelectRow={draft.selectRow}
            confirmButtonOptions={draft.confirmButtonOptions}
            initiallyFocusedOptionKey={initiallyFocusedOptionKey}
            onBackButtonPress={goBack}
            title="workspace.netsuite.exportGuestReportsTo"
            listEmptyContent={listEmptyContent}
            shouldShowListEmptyContent={!textInputOptions.value}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.NETSUITE}
            shouldBeBlocked={shouldHideGuestReportExportEntity(isReimbursable, config)}
            pendingAction={settingsPendingAction([settingName], config?.pendingFields)}
            errors={getLatestErrorField(config, settingName)}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={() => clearNetSuiteErrorField(policyID, settingName)}
        />
    );
}

export default withPolicyConnections(DynamicNetSuiteExportExpensesGuestEntitySelectPage);
