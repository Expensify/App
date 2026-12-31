import BlockingView from '@components/BlockingViews/BlockingView';
import type {ListItem} from '@components/SelectionList/types';
import SelectionScreen from '@components/SelectionScreen';
import Text from '@components/Text';

import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import useExpensifyCardProgramFeeds from '@hooks/useExpensifyCardProgramFeeds';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useSelectionListSearch from '@hooks/useSelectionListSearch';
import useThemeStyles from '@hooks/useThemeStyles';
import useTravelBillingFundID from '@hooks/useTravelBillingFundID';

import {
    clearBusinessCentralErrorField,
    updateBusinessCentralReimbursementBankAccount,
    updateBusinessCentralSettlementsBankAccount,
    updateBusinessCentralTravelBillingSettlementsBankAccount,
} from '@libs/actions/connections/BusinessCentral';
import {getCardSettings, isExpensifyCardFullySetUp} from '@libs/CardUtils';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {settingsPendingAction} from '@libs/PolicyUtils';
import {getIsTravelBillingEnabled, getTravelBillingCardSettingsKey} from '@libs/TravelBillingUtils';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React from 'react';
import {View} from 'react-native';

type BankAccountListItem = ListItem & {
    value: string;
};

type BusinessCentralBankAccountSelectPageProps = WithPolicyConnectionsProps &
    PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_BANK_ACCOUNT_SELECTOR>;

/** Picks the bank account Business Central records reimbursements, Expensify Card settlements or Consolidated Travel Billing settlements against, depending on the setting in the route. */
function BusinessCentralBankAccountSelectPage({policy, route}: BusinessCentralBankAccountSelectPageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['Telescope']);
    const policyID = policy?.id;
    const settingName = route.params.settingName;
    const businessCentralConfig = policy?.connections?.businessCentral?.config;
    const selectedBankAccountID = businessCentralConfig?.sync?.[settingName];
    const backPath = policyID ? ROUTES.POLICY_ACCOUNTING_BUSINESS_CENTRAL_ADVANCED.getRoute(policyID) : undefined;
    const allCardSettings = useExpensifyCardProgramFeeds(policyID);
    const isExpensifyCardsEnabled = Object.values(allCardSettings ?? {}).some((cardSetting) => isExpensifyCardFullySetUp(policy, cardSetting));
    const travelBillingFundID = useTravelBillingFundID(policyID);
    const [cardSettings] = useOnyx(getTravelBillingCardSettingsKey(travelBillingFundID));
    const travelSettings = getCardSettings(cardSettings, CONST.TRAVEL.PROGRAM_TRAVEL_US);
    const isTravelBillingEnabled = getIsTravelBillingEnabled(travelSettings);
    const bankAccountSettings = {
        [CONST.BUSINESS_CENTRAL_CONFIG.REIMBURSEMENT_BANK_ACCOUNT_ID]: {
            shouldBeBlocked: !(businessCentralConfig?.sync?.syncReimbursedReports ?? true),
            translationKey: 'reimbursementBankAccount',
            updateBankAccount: updateBusinessCentralReimbursementBankAccount,
        },
        [CONST.BUSINESS_CENTRAL_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID]: {
            shouldBeBlocked: !isExpensifyCardsEnabled || !(businessCentralConfig?.sync?.syncExpensifyCardSettlements ?? false),
            translationKey: 'settlementsBankAccount',
            updateBankAccount: updateBusinessCentralSettlementsBankAccount,
        },
        [CONST.BUSINESS_CENTRAL_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID]: {
            shouldBeBlocked: !isTravelBillingEnabled || !(businessCentralConfig?.sync?.syncTravelInvoicingSettlements ?? false),
            translationKey: 'travelBillingSettlementsBankAccount',
            updateBankAccount: updateBusinessCentralTravelBillingSettlementsBankAccount,
        },
    } as const;
    // An unknown setting in the route falls back to the reimbursement bank account.
    const {shouldBeBlocked, translationKey, updateBankAccount} =
        bankAccountSettings[settingName in bankAccountSettings ? settingName : CONST.BUSINESS_CENTRAL_CONFIG.REIMBURSEMENT_BANK_ACCOUNT_ID];

    const data: BankAccountListItem[] =
        policy?.connections?.businessCentral?.data?.bankAccounts?.map((bankAccount) => ({
            value: bankAccount.id,
            text: `${bankAccount.number} ${bankAccount.name}`,
            keyForList: bankAccount.id,
            isSelected: selectedBankAccountID === bankAccount.id,
        })) ?? [];
    const {filteredData, textInputOptions} = useSelectionListSearch(data);

    const headerContent = (
        <View>
            <Text style={[styles.ph5, styles.pb5]}>{translate(`workspace.businessCentral.advanced.${translationKey}.description`)}</Text>
        </View>
    );

    const listEmptyContent = (
        <BlockingView
            icon={illustrations.Telescope}
            iconWidth={variables.emptyListIconWidth}
            iconHeight={variables.emptyListIconHeight}
            title={translate('workspace.businessCentral.noBankAccountsFound')}
            subtitle={translate('workspace.businessCentral.noBankAccountsFoundDescription')}
            containerStyle={styles.pb10}
        />
    );

    const selectBankAccount = (item: BankAccountListItem) => {
        if (item.value !== selectedBankAccountID && policyID) {
            updateBankAccount(policyID, item.value, selectedBankAccountID);
        }
        Navigation.goBack(backPath);
    };

    const draft = useAccountingSelectionDraft(filteredData, selectBankAccount, data);

    return (
        <SelectionScreen
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            shouldBeBlocked={shouldBeBlocked}
            displayName="BusinessCentralBankAccountSelectPage"
            title={`workspace.businessCentral.advanced.${translationKey}.label`}
            data={draft.data}
            textInputOptions={textInputOptions}
            headerContent={headerContent}
            listEmptyContent={listEmptyContent}
            onSelectRow={draft.selectRow}
            confirmButtonOptions={draft.confirmButtonOptions}
            initiallyFocusedOptionKey={selectedBankAccountID}
            onBackButtonPress={() => Navigation.goBack(backPath)}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL}
            pendingAction={settingsPendingAction([settingName], businessCentralConfig?.pendingFields)}
            errors={getLatestErrorField(businessCentralConfig, settingName)}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={() => policyID && clearBusinessCentralErrorField(policyID, settingName)}
        />
    );
}

export default withPolicyConnections(BusinessCentralBankAccountSelectPage);
