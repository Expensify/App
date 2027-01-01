/**
 * Liability account selector for QuickBooks Online, Xero, and NetSuite Expensify Card continuous reconciliation.
 */
import BlockingView from '@components/BlockingViews/BlockingView';
import FormHelpMessage from '@components/FormHelpMessage';
import type {SelectorType} from '@components/SelectionScreen';
import SelectionScreen from '@components/SelectionScreen';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useReconciliationFundID from '@hooks/useReconciliationFundID';
import useThemeStyles from '@hooks/useThemeStyles';

import {getConnectionNameFromRouteParam} from '@libs/AccountingUtils';
import {
    canChangeReconciliationLiabilityAccount,
    getConnectionLiabilityAccountsForReconciliation,
    getWaitingSettlementsCount,
    isLiabilityAccountPickerConnection,
} from '@libs/CardReconciliationUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';

import type {SettingsNavigatorParamList} from '@navigation/types';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import variables from '@styles/variables';

import {setCardReconciliationLiabilityAccountDraft, toggleContinuousReconciliation} from '@userActions/Card';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import {isExpensifyCardContinuousReconciliationEnabledSelector} from '@selectors/Card';
import React, {useState} from 'react';
import {View} from 'react-native';

type DynamicReconciliationLiabilityAccountSelectPageProps = WithPolicyConnectionsProps &
    PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_RECONCILIATION_LIABILITY_ACCOUNT_SELECT>;

function DynamicReconciliationLiabilityAccountSelectPage({policy, route}: DynamicReconciliationLiabilityAccountSelectPageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['Telescope']);

    const policyID = policy?.id ?? String(CONST.DEFAULT_NUMBER_ID);
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.WORKSPACE_ACCOUNTING_RECONCILIATION_LIABILITY_ACCOUNT_SELECT.path);
    const connectionName = getConnectionNameFromRouteParam(route.params.connection);

    const {fundID: effectiveDomainID} = useReconciliationFundID(policy?.id);
    const [continuousReconciliation] = useOnyx(`${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_USE_CONTINUOUS_RECONCILIATION}${effectiveDomainID}`, {
        selector: isExpensifyCardContinuousReconciliationEnabledSelector,
    });
    const [currentConnectionName] = useOnyx(`${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_CONTINUOUS_RECONCILIATION_CONNECTION}${effectiveDomainID}`);
    const [storedLiabilityAccountID] = useOnyx(`${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_RECONCILIATION_LIABILITY_ACCOUNT_ID}${effectiveDomainID}`);
    const [pendingAction] = useOnyx(`${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_USE_CONTINUOUS_RECONCILIATION_PENDING_ACTION}${effectiveDomainID}`);

    const eligibleAccounts = getConnectionLiabilityAccountsForReconciliation(policy?.connections, connectionName);
    const existingAccount = eligibleAccounts.find((account) => account.id === storedLiabilityAccountID);
    const [selectedAccountID, setSelectedAccountID] = useState<string | undefined>(existingAccount?.id ?? storedLiabilityAccountID);

    const data: Array<SelectorType<string>> = eligibleAccounts.map((account) => ({
        value: account.id,
        text: account.name,
        keyForList: account.id,
        isSelected: account.id === selectedAccountID,
    }));

    const isChangingActiveAccount = !!continuousReconciliation && !!existingAccount && !!selectedAccountID && selectedAccountID !== existingAccount.id;
    const waitingSettlementsCount = getWaitingSettlementsCount(policy?.connections, connectionName);
    const isChangeAllowed = canChangeReconciliationLiabilityAccount(policy?.connections, connectionName);
    const isChangeBlocked = isChangingActiveAccount && !isChangeAllowed;

    let feedbackMessage = '';
    if (isChangeBlocked && existingAccount) {
        feedbackMessage = translate('workspace.accounting.waitingSettlementsBlock', {
            count: waitingSettlementsCount,
            oldAccountName: existingAccount.name,
        });
    } else if (isChangingActiveAccount && existingAccount) {
        feedbackMessage = translate('workspace.accounting.liabilityAccountChangeWarning', existingAccount.name);
    }

    const selectAccountRow = (row: SelectorType<string>) => {
        setSelectedAccountID(row.value);
    };

    const saveAccount = () => {
        if (!selectedAccountID || !policy?.id || !isLiabilityAccountPickerConnection(connectionName) || isChangeBlocked) {
            return;
        }
        if (continuousReconciliation) {
            toggleContinuousReconciliation(effectiveDomainID, policy.id, true, connectionName, currentConnectionName, selectedAccountID, storedLiabilityAccountID);
        } else {
            // Keep the chosen account in Onyx until the admin turns CR on, because ToggleCardContinuousReconciliation only persists card NVPs when enabling.
            setCardReconciliationLiabilityAccountDraft(effectiveDomainID, selectedAccountID);
        }
        Navigation.goBack(backPath);
    };

    const listEmptyContent = (
        <BlockingView
            icon={illustrations.Telescope}
            iconWidth={variables.emptyListIconWidth}
            iconHeight={variables.emptyListIconHeight}
            title={translate('workspace.accounting.noLiabilityAccountsFound')}
            subtitle={translate('workspace.accounting.noLiabilityAccountsFoundDescription')}
            containerStyle={styles.pb10}
        />
    );

    const listFooterContent = feedbackMessage ? (
        <View style={[styles.ph5, styles.pt3, styles.pb2]}>
            <FormHelpMessage
                isError={isChangeBlocked}
                shouldShowRedDotIndicator={isChangeBlocked}
                message={feedbackMessage}
            />
        </View>
    ) : null;

    return (
        <SelectionScreen
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            displayName="DynamicReconciliationLiabilityAccountSelectPage"
            title="workspace.accounting.liabilityAccount"
            data={data}
            onSelectRow={selectAccountRow}
            initiallyFocusedOptionKey={selectedAccountID}
            onBackButtonPress={() => Navigation.goBack(backPath)}
            connectionName={connectionName}
            listEmptyContent={listEmptyContent}
            listFooterContent={data.length > 0 ? listFooterContent : null}
            pendingAction={pendingAction}
            confirmButtonOptions={{
                showButton: data.length > 0,
                text: translate('common.save'),
                isDisabled: !selectedAccountID || isChangeBlocked,
                onConfirm: saveAccount,
            }}
        />
    );
}

export default withPolicyConnections(DynamicReconciliationLiabilityAccountSelectPage);
