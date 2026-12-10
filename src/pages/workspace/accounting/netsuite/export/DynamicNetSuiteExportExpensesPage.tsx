import ConnectionLayout from '@components/ConnectionLayout';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {getNetSuiteCreditCardAccounts} from '@libs/NetSuiteUtils';
import Parser from '@libs/Parser';
import {areSettingsInErrorFields, settingsPendingAction} from '@libs/PolicyUtils';

import {
    exportExpensesDestinationSettingName,
    getGuestReportExportSettingName,
    isGuestReportExportEntityInactive,
    isGuestVendorExport,
    isNonReimbursableCreditCardChargeExport,
    shouldHideGuestReportExportEntity,
    shouldHideJournalPostingPreference,
    shouldHideNonReimbursableCreditCardAccount,
    shouldHideNonReimbursableJournalPostingAccount,
    shouldHideReimbursableDefaultVendor,
    shouldHideReimbursableJournalPostingAccount,
} from '@pages/workspace/accounting/netsuite/utils';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import {useRoute} from '@react-navigation/native';
import React from 'react';

function DynamicNetSuiteExportExpensesPage({policy}: WithPolicyConnectionsProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const policyID = policy?.id;
    const route = useRoute<PlatformStackRouteProp<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_NETSUITE_EXPORT_EXPENSES>>();
    const params = route.params;
    const isReimbursable = params.expenseType === CONST.NETSUITE_EXPENSE_TYPE.REIMBURSABLE;
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.POLICY_ACCOUNTING_NETSUITE_EXPORT_EXPENSES.path);

    const config = policy?.connections?.netsuite?.options.config;

    const exportDestinationSettingName = exportExpensesDestinationSettingName(isReimbursable);
    const exportDestination = config?.[exportDestinationSettingName];
    const helperTextType = isReimbursable ? 'reimbursableDescription' : 'nonReimbursableDescription';

    const {vendors, employees, payableList} = policy?.connections?.netsuite?.options?.data ?? {};

    const defaultVendor = vendors?.find(({id}) => id === config?.defaultVendor);
    const isDefaultVendorSet = !!defaultVendor?.name;
    const isCreditCardChargeExport = isNonReimbursableCreditCardChargeExport(config);

    const selectedPayableAccount = payableList?.find(({id}) => id === config?.payableAcct);
    const selectedCreditCardAccount = getNetSuiteCreditCardAccounts(policy ?? undefined).find(({id}) => id === config?.creditCardAccount);

    const selectedReimbursablePayableAccount = payableList?.find(({id}) => id === config?.reimbursablePayableAccount);

    const isGuestVendor = isGuestVendorExport(isReimbursable, config);
    const guestSettingName = getGuestReportExportSettingName(isReimbursable, config);
    const selectedGuestID = isGuestVendor ? config?.guestExportPoolVendor : config?.guestExportPoolEmployee;
    const selectedGuestEntity = isGuestVendor ? vendors?.find(({id}) => id === selectedGuestID) : employees?.find(({id}) => id === selectedGuestID);
    const isGuestEntityInactive = isGuestReportExportEntityInactive(isReimbursable, policy);
    let guestEntityValue: string | undefined = translate('workspace.netsuite.matchEmail');
    if (selectedGuestEntity?.name) {
        guestEntityValue = selectedGuestEntity.name;
    } else if (isGuestEntityInactive) {
        guestEntityValue = translate('workspace.netsuite.inactiveGuestEntity');
    } else if (selectedGuestID) {
        guestEntityValue = undefined;
    }

    const navigateToStep = (path: Parameters<typeof createDynamicRoute>[0]) => {
        if (!policyID) {
            return;
        }
        Navigation.navigate(createDynamicRoute(path));
    };

    return (
        <ConnectionLayout
            displayName="DynamicNetSuiteExportExpensesPage"
            onBackButtonPress={() => Navigation.goBack(backPath)}
            headerTitle={`workspace.accounting.${isReimbursable ? 'exportOutOfPocket' : 'exportCompanyCard'}`}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={styles.pb2}
            titleStyle={styles.ph5}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.NETSUITE}
        >
            <OfflineWithFeedback pendingAction={settingsPendingAction([exportDestinationSettingName], config?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.EXPORT_EXPENSES_EXPORT_AS}
                    name={translate('workspace.accounting.exportAs')}
                    value={exportDestination ? translate(`workspace.netsuite.exportDestination.values.${exportDestination}.label`) : undefined}
                    onPress={() => navigateToStep(DYNAMIC_ROUTES.POLICY_ACCOUNTING_NETSUITE_EXPORT_EXPENSES_DESTINATION_SELECT.path)}
                >
                    {areSettingsInErrorFields([exportDestinationSettingName], config?.errorFields) && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                </MenuItemField>
                {!!exportDestination && (
                    <MenuItem.HelpTextHTML>
                        {Parser.replace(
                            translate(
                                // Credit card charges apply only to company cards, so they have no reimbursable description
                                exportDestination === CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE
                                    ? 'workspace.netsuite.exportDestination.values.CREDIT_CARD_CHARGE.nonReimbursableDescription'
                                    : `workspace.netsuite.exportDestination.values.${exportDestination}.${helperTextType}`,
                            ),
                        )}
                    </MenuItem.HelpTextHTML>
                )}
            </OfflineWithFeedback>
            {!shouldHideReimbursableDefaultVendor(isReimbursable, config) && (
                <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.NETSUITE_CONFIG.DEFAULT_VENDOR], config?.pendingFields)}>
                    <MenuItemField
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.EXPORT_EXPENSES_DEFAULT_VENDOR}
                        name={translate('workspace.accounting.defaultVendor')}
                        value={defaultVendor?.name}
                        onPress={() => navigateToStep(DYNAMIC_ROUTES.POLICY_ACCOUNTING_NETSUITE_EXPORT_EXPENSES_VENDOR_SELECT.path)}
                    >
                        {areSettingsInErrorFields([CONST.NETSUITE_CONFIG.DEFAULT_VENDOR], config?.errorFields) && (
                            <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                        )}
                    </MenuItemField>
                    {isCreditCardChargeExport && <MenuItem.HelpTextHTML>{translate('workspace.netsuite.creditCardChargeDefaultVendorHelperText', isDefaultVendorSet)}</MenuItem.HelpTextHTML>}
                </OfflineWithFeedback>
            )}
            {!shouldHideNonReimbursableCreditCardAccount(isReimbursable, config) && (
                <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.NETSUITE_CONFIG.CREDIT_CARD_ACCOUNT], config?.pendingFields)}>
                    <MenuItemField
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.EXPORT_EXPENSES_CREDIT_CARD_ACCOUNT}
                        name={translate('workspace.netsuite.creditCardAccount')}
                        value={selectedCreditCardAccount?.name}
                        onPress={() => navigateToStep(DYNAMIC_ROUTES.POLICY_ACCOUNTING_NETSUITE_EXPORT_EXPENSES_CREDIT_CARD_ACCOUNT_SELECT.path)}
                    >
                        {areSettingsInErrorFields([CONST.NETSUITE_CONFIG.CREDIT_CARD_ACCOUNT], config?.errorFields) && (
                            <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                        )}
                    </MenuItemField>
                    <MenuItem.HelpTextHTML>{translate('workspace.netsuite.creditCardAccountHelperText', !!selectedCreditCardAccount?.name)}</MenuItem.HelpTextHTML>
                </OfflineWithFeedback>
            )}
            {!shouldHideNonReimbursableJournalPostingAccount(isReimbursable, config) && (
                <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.NETSUITE_CONFIG.PAYABLE_ACCT], config?.pendingFields)}>
                    <MenuItemField
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.EXPORT_EXPENSES_NON_REIMBURSABLE_JOURNAL_POSTING_ACCOUNT}
                        name={translate('workspace.netsuite.nonReimbursableJournalPostingAccount')}
                        value={selectedPayableAccount?.name}
                        onPress={() => navigateToStep(DYNAMIC_ROUTES.POLICY_ACCOUNTING_NETSUITE_EXPORT_EXPENSES_PAYABLE_ACCOUNT_SELECT.path)}
                    >
                        {areSettingsInErrorFields([CONST.NETSUITE_CONFIG.PAYABLE_ACCT], config?.errorFields) && (
                            <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                        )}
                    </MenuItemField>
                </OfflineWithFeedback>
            )}
            {!shouldHideReimbursableJournalPostingAccount(isReimbursable, config) && (
                <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.NETSUITE_CONFIG.REIMBURSABLE_PAYABLE_ACCOUNT], config?.pendingFields)}>
                    <MenuItemField
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.EXPORT_EXPENSES_REIMBURSABLE_JOURNAL_POSTING_ACCOUNT}
                        name={translate('workspace.netsuite.reimbursableJournalPostingAccount')}
                        value={selectedReimbursablePayableAccount?.name}
                        onPress={() => navigateToStep(DYNAMIC_ROUTES.POLICY_ACCOUNTING_NETSUITE_EXPORT_EXPENSES_PAYABLE_ACCOUNT_SELECT.path)}
                    >
                        {areSettingsInErrorFields([CONST.NETSUITE_CONFIG.REIMBURSABLE_PAYABLE_ACCOUNT], config?.errorFields) && (
                            <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                        )}
                    </MenuItemField>
                </OfflineWithFeedback>
            )}
            {!shouldHideJournalPostingPreference(isReimbursable, config) && (
                <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.NETSUITE_CONFIG.JOURNAL_POSTING_PREFERENCE], config?.pendingFields)}>
                    <MenuItemField
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.EXPORT_EXPENSES_JOURNAL_POSTING_PREFERENCE}
                        name={translate('workspace.netsuite.journalPostingPreference.label')}
                        value={translate(
                            `workspace.netsuite.journalPostingPreference.values.${config?.journalPostingPreference ?? CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_INDIVIDUAL_LINE}`,
                        )}
                        onPress={() => navigateToStep(DYNAMIC_ROUTES.POLICY_ACCOUNTING_NETSUITE_EXPORT_EXPENSES_JOURNAL_POSTING_PREFERENCE_SELECT.path)}
                    >
                        {areSettingsInErrorFields([CONST.NETSUITE_CONFIG.JOURNAL_POSTING_PREFERENCE], config?.errorFields) && (
                            <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                        )}
                    </MenuItemField>
                </OfflineWithFeedback>
            )}
            {!shouldHideGuestReportExportEntity(isReimbursable, config) && (
                <OfflineWithFeedback pendingAction={settingsPendingAction([guestSettingName], config?.pendingFields)}>
                    <MenuItemField
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.EXPORT_EXPENSES_GUEST_REPORT_ENTITY}
                        name={translate('workspace.netsuite.exportGuestReportsTo')}
                        value={guestEntityValue}
                        onPress={() => navigateToStep(DYNAMIC_ROUTES.POLICY_ACCOUNTING_NETSUITE_EXPORT_EXPENSES_GUEST_ENTITY_SELECT.path)}
                    >
                        {(areSettingsInErrorFields([guestSettingName], config?.errorFields) || isGuestEntityInactive) && (
                            <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                        )}
                    </MenuItemField>
                    {isGuestEntityInactive && (
                        <MenuItem.HelpTextHTML>
                            {translate(isGuestVendor ? 'workspace.netsuite.inactiveGuestVendorDescription' : 'workspace.netsuite.inactiveGuestEmployeeDescription')}
                        </MenuItem.HelpTextHTML>
                    )}
                </OfflineWithFeedback>
            )}
        </ConnectionLayout>
    );
}

export default withPolicyConnections(DynamicNetSuiteExportExpensesPage);
