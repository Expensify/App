import ConnectionLayout from '@components/ConnectionLayout';
import RenderHTML from '@components/RenderHTML';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import Text from '@components/Text';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useEnvironment from '@hooks/useEnvironment';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useReconciliationFundID from '@hooks/useReconciliationFundID';
import useScreenBoundDynamicRoute from '@hooks/useScreenBoundDynamicRoute';
import useThemeStyles from '@hooks/useThemeStyles';
import useTravelBillingFundID from '@hooks/useTravelBillingFundID';

import {getConnectionNameFromRouteParam} from '@libs/AccountingUtils';
import {getLastFourDigits} from '@libs/BankAccountUtils';
import {getCardProgramKey, getCardSettings, getConnectionBankAccountsForReconciliation} from '@libs/CardUtils';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {getDomainNameForPolicy} from '@libs/PolicyUtils';
import {getTravelSettlementAccount} from '@libs/TravelBillingUtils';
import {appendParam} from '@libs/Url';

import Navigation from '@navigation/Navigation';
import type {SettingsNavigatorParamList} from '@navigation/types';

import {setCardReconciliationAccount} from '@userActions/Card';
import {setTravelBillingReconciliationBankAccount, toggleTravelBillingContinuousReconciliation} from '@userActions/TravelBilling';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {BankAccountList, Policy} from '@src/types/onyx';
import type {ConnectionName} from '@src/types/onyx/Policy';

import type {OnyxEntry} from 'react-native-onyx';

import {useNavigationState} from '@react-navigation/native';
import React, {useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import RECONCILIATION_ACCOUNT_SETTINGS_TYPE from './constants';

type DynamicReconciliationAccountSettingsPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_RECONCILIATION_ACCOUNT_SETTINGS>;
type ReconciliationAccountSettingsLayoutProps = {
    policyID: string;
    connectionName: ConnectionName;
    connectionBankAccounts: ReturnType<typeof getConnectionBankAccountsForReconciliation>;
    goBack: () => void;
    description: string;
    html: string;
    onLinkPress?: () => void;
    selectedBankAccountID?: string;
    onSelectBankAccount: (newBankAccountID?: string) => void | Promise<void>;
};

type DynamicReconciliationProps = {
    policyID: string;

    /**
     * Only the Travel Billing feed reads this: its reconciliation settings always live on the workspace account, while an Expensify Card feed's live on whichever account owns
     * the feed and are keyed off the resolved fund instead.
     */
    // eslint-disable-next-line hosted/no-unused-prop-types
    workspaceAccountID: number;
    domainName: string;
    bankAccountList: OnyxEntry<BankAccountList>;
    goBack: () => void;
    connectionName: ConnectionName;
    connectionBankAccounts: ReturnType<typeof getConnectionBankAccountsForReconciliation>;
};

const policyConnectionsSelector = (policy: OnyxEntry<Policy>) => policy?.connections;
const policyWorkspaceAccountIDSelector = (policy: OnyxEntry<Policy>) => policy?.policyAccountID;

function ReconciliationAccountSettingsLayout({
    policyID,
    connectionName,
    connectionBankAccounts,
    goBack,
    description,
    html,
    onLinkPress,
    selectedBankAccountID,
    onSelectBankAccount,
}: ReconciliationAccountSettingsLayoutProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    const [draftBankAccountID, setDraftBankAccountID] = useState<string>();
    const selectedID = draftBankAccountID ?? selectedBankAccountID;

    const options = connectionBankAccounts.map((bankAccount) => ({
        text: bankAccount.name,
        value: bankAccount.id,
        keyForList: bankAccount.id,
        isSelected: bankAccount.id === selectedID,
    }));

    const confirmButtonOptions = {
        showButton: options.length > 0,
        text: translate('common.save'),
        onConfirm: () => onSelectBankAccount(selectedID),
        isDisabled: selectedID === selectedBankAccountID,
    };

    return (
        <ConnectionLayout
            displayName="ReconciliationAccountSettingsPage"
            headerTitle="workspace.accounting.reconciliationAccount"
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={[styles.flex1, styles.pb2]}
            connectionName={connectionName}
            shouldUseScrollView={false}
            onBackButtonPress={goBack}
        >
            <Text style={[styles.textNormal, styles.mb5, styles.ph5]}>{description}</Text>
            <View style={[styles.textNormal, styles.mb6, styles.ph5, styles.renderHTML, styles.flexRow]}>
                <RenderHTML
                    html={html}
                    onLinkPress={onLinkPress}
                />
            </View>

            <SelectionList
                data={options}
                onSelectRow={({value}) => setDraftBankAccountID(value)}
                confirmButtonOptions={confirmButtonOptions}
                addBottomSafeAreaPadding
                ListItem={SingleSelectListItem}
                initiallyFocusedItemKey={selectedBankAccountID}
            />
        </ConnectionLayout>
    );
}

function ExpensifyCardDynamicReconciliation({policyID, domainName, bankAccountList, goBack, connectionName, connectionBankAccounts}: DynamicReconciliationProps) {
    const {translate} = useLocalize();

    // The reconciliation pages carry their selected feed in the route, so this page configures the feed the admin
    // picked rather than the one the Expensify Card pages last used.
    const {fundID: defaultFundID} = useReconciliationFundID(policyID);

    const [cardSettings] = useOnyx(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${defaultFundID}`);
    const programKey = getCardProgramKey(cardSettings);
    const settings = getCardSettings(cardSettings, programKey);
    const paymentBankAccountID = settings?.paymentBankAccountID;

    // The reconciliation account is stored on the account that owns the card feed, which is a domain account for a domain-provisioned feed, so key it off the fund resolved
    // above rather than the workspace.
    const [reconciliationBankAccountID] = useOnyx(`${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_RECONCILIATION_BANK_ACCOUNT_ID}${defaultFundID}`);

    const selectedBankAccount = bankAccountList?.[paymentBankAccountID?.toString() ?? ''];
    const bankAccountNumber = selectedBankAccount?.accountData?.accountNumber ?? '';
    const settlementAccountEnding = getLastFourDigits(bankAccountNumber);
    const reconciliationDomainName = settings?.domainName ?? domainName;
    const {environmentURL} = useEnvironment();
    const buildDynamicRoute = useScreenBoundDynamicRoute();
    const isOpenedFromSettlementAccount = useNavigationState((state) => state.routes.at(state.index - 1)?.name === SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_EXPENSIFY_CARD_SETTINGS_ACCOUNT);

    const selectBankAccount = (newBankAccountID?: string) => {
        if (!newBankAccountID) {
            return;
        }
        setCardReconciliationAccount(defaultFundID, reconciliationDomainName, newBankAccountID, reconciliationBankAccountID);
        goBack();
    };

    return (
        <ReconciliationAccountSettingsLayout
            policyID={policyID}
            connectionName={connectionName}
            connectionBankAccounts={connectionBankAccounts}
            goBack={goBack}
            description={translate('workspace.accounting.chooseReconciliationAccount.chooseBankAccount')}
            html={translate(
                'workspace.accounting.chooseReconciliationAccount.settlementAccountReconciliation',
                `${environmentURL}${appendParam(buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_EXPENSIFY_CARD_SETTINGS_ACCOUNT.path), 'fundID', defaultFundID.toString())}`,
                settlementAccountEnding,
            )}
            onLinkPress={isOpenedFromSettlementAccount ? goBack : undefined}
            selectedBankAccountID={reconciliationBankAccountID}
            onSelectBankAccount={selectBankAccount}
        />
    );
}

function TravelBillingDynamicReconciliation({policyID, workspaceAccountID, domainName, bankAccountList, goBack, connectionName, connectionBankAccounts}: DynamicReconciliationProps) {
    const {translate} = useLocalize();

    const travelBillingFundID = useTravelBillingFundID(policyID);
    const [travelBillingCardSettings] = useOnyx(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${travelBillingFundID}`);
    const [travelBillingReconciliationBankAccountID] = useOnyx(`${ONYXKEYS.COLLECTION.TRAVEL_BILLING_RECONCILIATION_BANK_ACCOUNT_ID}${workspaceAccountID}`);
    const travelBillingSettings = getCardSettings(travelBillingCardSettings, CONST.TRAVEL.PROGRAM_TRAVEL_US);
    const travelBillingSettlementAccount = getTravelSettlementAccount(travelBillingSettings, bankAccountList);
    const settlementAccountEnding = travelBillingSettlementAccount?.last4 ?? '';

    const selectBankAccount = async (newBankAccountID?: string) => {
        if (!newBankAccountID) {
            return;
        }
        const [travelBillingContinuousReconciliation, travelBillingContinuousReconciliationConnection] = await Onyx.multiGet([
            `${ONYXKEYS.COLLECTION.TRAVEL_BILLING_USE_CONTINUOUS_RECONCILIATION}${workspaceAccountID}`,
            `${ONYXKEYS.COLLECTION.TRAVEL_BILLING_CONTINUOUS_RECONCILIATION_CONNECTION}${workspaceAccountID}`,
        ]);
        setTravelBillingReconciliationBankAccount(workspaceAccountID, domainName, newBankAccountID, travelBillingReconciliationBankAccountID);
        if (!travelBillingContinuousReconciliation) {
            toggleTravelBillingContinuousReconciliation(workspaceAccountID, true, connectionName, travelBillingContinuousReconciliationConnection);
        }
        goBack();
    };

    return (
        <ReconciliationAccountSettingsLayout
            policyID={policyID}
            connectionName={connectionName}
            connectionBankAccounts={connectionBankAccounts}
            goBack={goBack}
            description={translate('workspace.accounting.chooseReconciliationAccount.chooseTravelBillingBankAccount')}
            html={translate('workspace.accounting.chooseReconciliationAccount.travelBillingSettlementAccountReconciliation', settlementAccountEnding)}
            selectedBankAccountID={travelBillingReconciliationBankAccountID}
            onSelectBankAccount={selectBankAccount}
        />
    );
}

function DynamicReconciliationAccountSettingsPage({route}: DynamicReconciliationAccountSettingsPageProps) {
    const {policyID, connection, reconciliationAccountSettingsType} = route.params;
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.WORKSPACE_ACCOUNTING_RECONCILIATION_ACCOUNT_SETTINGS.path);

    const connectionName = getConnectionNameFromRouteParam(connection);
    const domainName = getDomainNameForPolicy(policyID);

    const [connections] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {selector: policyConnectionsSelector});
    const [workspaceAccountID = CONST.DEFAULT_NUMBER_ID] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {selector: policyWorkspaceAccountIDSelector});
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);

    const connectionBankAccounts = getConnectionBankAccountsForReconciliation(connections, connectionName);

    const goBack = () => {
        Navigation.goBack(backPath);
    };

    if (reconciliationAccountSettingsType === RECONCILIATION_ACCOUNT_SETTINGS_TYPE.TRAVEL_BILLING) {
        return (
            <TravelBillingDynamicReconciliation
                policyID={policyID}
                workspaceAccountID={workspaceAccountID}
                domainName={domainName}
                bankAccountList={bankAccountList}
                goBack={goBack}
                connectionName={connectionName}
                connectionBankAccounts={connectionBankAccounts}
            />
        );
    }

    return (
        <ExpensifyCardDynamicReconciliation
            policyID={policyID}
            workspaceAccountID={workspaceAccountID}
            domainName={domainName}
            bankAccountList={bankAccountList}
            goBack={goBack}
            connectionName={connectionName}
            connectionBankAccounts={connectionBankAccounts}
        />
    );
}

export default DynamicReconciliationAccountSettingsPage;
