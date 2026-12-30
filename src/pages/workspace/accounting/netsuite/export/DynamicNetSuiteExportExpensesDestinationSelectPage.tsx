import {ModalActions} from '@components/Modal/Global/ModalContext';
import type {ListItem} from '@components/SelectionList/types';
import SelectionScreen from '@components/SelectionScreen';

import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import useConfirmModal from '@hooks/useConfirmModal';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {updateNetSuiteNonReimbursableExpensesExportDestination, updateNetSuiteReimbursableExpensesExportDestination} from '@libs/actions/connections/NetSuiteCommands';
import {getLatestErrorField} from '@libs/ErrorUtils';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {settingsPendingAction} from '@libs/PolicyUtils';

import Navigation from '@navigation/Navigation';

import {exportExpensesDestinationSettingName, getNonReimbursableNetSuiteExportDestinations} from '@pages/workspace/accounting/netsuite/utils';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import {clearNetSuiteErrorField} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import type {ValueOf} from 'type-fest';

import {useRoute} from '@react-navigation/native';
import React, {useRef} from 'react';

type MenuListItem = ListItem & {
    value: ValueOf<typeof CONST.NETSUITE_EXPORT_DESTINATION>;
};

function DynamicNetSuiteExportExpensesDestinationSelectPage({policy}: WithPolicyConnectionsProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {showConfirmModal} = useConfirmModal();
    const isConfirmingOrSaved = useRef(false);
    const policyID = policy?.id;
    const netSuiteConnection = policy?.connections?.netsuite;
    const config = netSuiteConnection?.options.config;

    const route = useRoute<PlatformStackRouteProp<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_NETSUITE_EXPORT_EXPENSES_DESTINATION_SELECT>>();
    const params = route.params;
    const isReimbursable = params.expenseType === CONST.NETSUITE_EXPENSE_TYPE.REIMBURSABLE;
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.POLICY_ACCOUNTING_NETSUITE_EXPORT_EXPENSES_DESTINATION_SELECT.path);

    const currentSettingName = exportExpensesDestinationSettingName(isReimbursable);
    const currentDestination = config?.[currentSettingName];

    const exportDestinations = isReimbursable
        ? Object.values(CONST.NETSUITE_EXPORT_DESTINATION).filter((destination) => destination !== CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE)
        : getNonReimbursableNetSuiteExportDestinations(config, netSuiteConnection);

    const data: MenuListItem[] = exportDestinations.map((dateType) => ({
        value: dateType,
        text: translate(`workspace.netsuite.exportDestination.values.${dateType}.label`),
        alternateText:
            !isReimbursable && dateType === CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE
                ? translate('workspace.netsuite.exportDestination.values.CREDIT_CARD_CHARGE.legacyTaxHelper')
                : undefined,
        keyForList: dateType,
        isSelected: currentDestination === dateType,
    }));

    const goBack = () => {
        Navigation.goBack(backPath);
    };

    const applyDestination = (value: ValueOf<typeof CONST.NETSUITE_EXPORT_DESTINATION>) => {
        if (!policyID) {
            return;
        }
        if (isReimbursable) {
            updateNetSuiteReimbursableExpensesExportDestination(
                policyID,
                value,
                currentDestination ?? CONST.NETSUITE_EXPORT_DESTINATION.EXPENSE_REPORT,
                config?.nonreimbursableExpensesExportDestination,
                config?.guestExportPoolEmployee,
                config?.guestExportPoolVendor,
            );
        } else {
            updateNetSuiteNonReimbursableExpensesExportDestination(
                policyID,
                value,
                currentDestination ?? CONST.NETSUITE_EXPORT_DESTINATION.VENDOR_BILL,
                config?.reimbursableExpensesExportDestination,
                config?.guestExportPoolEmployee,
            );
        }
        goBack();
    };

    const selectDestination = async (row: MenuListItem) => {
        if (isConfirmingOrSaved.current) {
            return;
        }
        if (!policyID) {
            goBack();
            return;
        }

        isConfirmingOrSaved.current = true;
        if (!isReimbursable && row.value === CONST.NETSUITE_EXPORT_DESTINATION.EXPENSE_REPORT && policy?.areCompanyCardsEnabled) {
            const {action} = await showConfirmModal({
                title: translate('common.areYouSure'),
                prompt: translate('workspace.netsuite.exportDestination.expenseReportDestinationConfirmDescription'),
                confirmText: translate('common.confirm'),
                cancelText: translate('common.cancel'),
            });
            if (action !== ModalActions.CONFIRM) {
                isConfirmingOrSaved.current = false;
                return;
            }
        }
        applyDestination(row.value);
    };

    const pendingAction = settingsPendingAction([currentSettingName], config?.pendingFields);
    const errors = getLatestErrorField(config, currentSettingName);

    const draft = useAccountingSelectionDraft(data, (row) => {
        selectDestination(row);
        // This page owns the submission guard because confirmation finishes asynchronously.
        return false;
    });

    return (
        <SelectionScreen
            displayName="DynamicNetSuiteExportExpensesDestinationSelectPage"
            title="workspace.accounting.exportAs"
            data={draft.data}
            onSelectRow={draft.selectRow}
            confirmButtonOptions={draft.confirmButtonOptions}
            initiallyFocusedOptionKey={data.find((mode) => mode.isSelected)?.keyForList}
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            onBackButtonPress={goBack}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.NETSUITE}
            pendingAction={pendingAction}
            errors={errors}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={() => clearNetSuiteErrorField(policyID, currentSettingName)}
            alternateNumberOfSupportedLines={3}
        />
    );
}

export default withPolicyConnections(DynamicNetSuiteExportExpensesDestinationSelectPage);
