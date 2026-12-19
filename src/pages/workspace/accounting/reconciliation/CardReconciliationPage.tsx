import CardFeedIcon from '@components/CardFeedIcon';
import FeedSelector from '@components/FeedSelector';
import FormHelpMessage from '@components/FormHelpMessage';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import RenderHTML from '@components/RenderHTML';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';

import useEnvironment from '@hooks/useEnvironment';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useReconciliationFundID from '@hooks/useReconciliationFundID';
import useThemeStyles from '@hooks/useThemeStyles';
import useWorkspaceAccountID from '@hooks/useWorkspaceAccountID';

import {getAccountingIntegrationDisplayName, getConnectionNameFromRouteParam} from '@libs/AccountingUtils';
import {openPolicyAccountingPage} from '@libs/actions/PolicyConnections';
import {getCardSettings, getConnectionBankAccountsForReconciliation, isExpensifyCardFullySetUp} from '@libs/CardUtils';
import {getExpensifyCardFeedDescription} from '@libs/ExpensifyCardFeedSelectorUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {
    formatSageIntacctJournalLabel,
    formatSageIntacctLiabilityAccount,
    getResolvedSageIntacctReconciliationCard,
    getResolvedSageIntacctReconciliationJournal,
    getSageIntacctJournalBookLabel,
    isSageIntacctReconciliationJournalValid,
} from '@libs/PolicyUtils';

import Navigation from '@navigation/Navigation';
import type {SettingsNavigatorParamList} from '@navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import variables from '@styles/variables';

import {toggleContinuousReconciliation} from '@userActions/Card';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import type {TupleToUnion} from 'type-fest';

import {isExpensifyCardContinuousReconciliationEnabledSelector} from '@selectors/Card';
import React, {useEffect} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

type CardReconciliationPageProps = WithPolicyConnectionsProps & PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.CARD_RECONCILIATION>;

type AccountingConnectionName = TupleToUnion<typeof CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES>;

function CardReconciliationPage({policy, route}: CardReconciliationPageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    const policyID = policy?.id;
    const {environmentURL} = useEnvironment();

    // Continuous Reconciliation is configured per card feed, and this workspace can sit on more than one: its own
    // workspace-provisioned feed plus any domain feed it is linked to that no other workspace has claimed. The
    // candidates are the feeds the admin may configure from here. The selected one comes from the route, defaulting to
    // the feed useDefaultFundID resolves.
    const {candidates, fundID: effectiveDomainID} = useReconciliationFundID(policyID);
    const [cardSettings] = useOnyx(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${effectiveDomainID}`);

    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [domains] = useOnyx(ONYXKEYS.COLLECTION.DOMAIN);
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);
    const selectedFeedName = getExpensifyCardFeedDescription(cardSettings, policies, domains, effectiveDomainID, cardList);

    // Hide the selector only when the sole candidate is this workspace's own feed, where naming it would tell the admin
    // nothing they do not already know. Any other case shows it, including a single feed owned by a domain or another
    // workspace: the selector names the feed the toggle applies to, so that ambiguity needs no separate message.
    const workspaceAccountID = useWorkspaceAccountID(policyID);
    const shouldShowFeedSelector = candidates.length > 1 || (candidates.length === 1 && candidates.at(0)?.fundID !== workspaceAccountID);

    const [continuousReconciliation] = useOnyx(`${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_USE_CONTINUOUS_RECONCILIATION}${effectiveDomainID}`, {
        selector: isExpensifyCardContinuousReconciliationEnabledSelector,
    });
    const [continuousReconciliationPendingAction] = useOnyx(`${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_USE_CONTINUOUS_RECONCILIATION_PENDING_ACTION}${effectiveDomainID}`);
    const [reconciliationBankAccountID] = useOnyx(`${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_RECONCILIATION_BANK_ACCOUNT_ID}${effectiveDomainID}`);
    const [reconciliationLiabilityAccountID] = useOnyx(`${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_RECONCILIATION_LIABILITY_ACCOUNT_ID}${effectiveDomainID}`);

    useEffect(() => {
        if (continuousReconciliation !== undefined || !policyID) {
            return;
        }
        openPolicyAccountingPage(policyID);
    }, [continuousReconciliation, policyID]);

    const resolvedCardSettings = getCardSettings(cardSettings);
    const paymentBankAccountID = resolvedCardSettings?.paymentBankAccountID ?? CONST.DEFAULT_NUMBER_ID;

    const {connection} = route.params;
    const connectionName = getConnectionNameFromRouteParam(connection) as AccountingConnectionName;
    const isSageIntacct = connectionName === CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT;
    const autoSync = !!policy?.connections?.[connectionName]?.config?.autoSync?.enabled;
    const shouldShow = isExpensifyCardFullySetUp(policy, cardSettings);

    const connectionBankAccounts = getConnectionBankAccountsForReconciliation(policy?.connections, connectionName);
    const bankAccountTitle = connectionBankAccounts.find((account) => account.id === reconciliationBankAccountID)?.name ?? '';

    const resolvedSageIntacctCard = getResolvedSageIntacctReconciliationCard(policy, reconciliationLiabilityAccountID, !!continuousReconciliation);
    const resolvedSageIntacctLiabilityAccount = formatSageIntacctLiabilityAccount(resolvedSageIntacctCard?.value, resolvedSageIntacctCard?.liabilityAccountTitle);
    const resolvedSageIntacctJournal = getResolvedSageIntacctReconciliationJournal(policy, !!continuousReconciliation);
    const isSageIntacctJournalValid = isSageIntacctReconciliationJournalValid(policy, resolvedSageIntacctJournal);
    const isSageIntacctMissingRequiredSelection = isSageIntacct && (!resolvedSageIntacctCard || !isSageIntacctJournalValid);

    const toggleReconciliation = async (value: boolean) => {
        if (!policyID) {
            return;
        }
        const currentConnectionName = await Onyx.get(`${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_CONTINUOUS_RECONCILIATION_CONNECTION}${effectiveDomainID}`);
        toggleContinuousReconciliation(
            effectiveDomainID,
            policyID,
            value,
            connectionName,
            currentConnectionName,
            value && isSageIntacct ? resolvedSageIntacctCard?.id : undefined,
            reconciliationLiabilityAccountID,
        );
        if (value) {
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_ACCOUNTING_RECONCILIATION_ACCOUNT_SETTINGS.path));
        }
    };

    let accountingAdvancedSettingsLink;
    if (!policyID) {
        accountingAdvancedSettingsLink = '';
    } else {
        switch (connection) {
            case CONST.POLICY.CONNECTIONS.ROUTE.QBO:
                accountingAdvancedSettingsLink = `${environmentURL}/${ROUTES.WORKSPACE_ACCOUNTING_CARD_RECONCILIATION.getRoute(policyID, connection)}/${DYNAMIC_ROUTES.WORKSPACE_ACCOUNTING_QUICKBOOKS_ONLINE_AUTO_SYNC.path}`;
                break;
            case CONST.POLICY.CONNECTIONS.ROUTE.XERO:
                accountingAdvancedSettingsLink = `${environmentURL}/${ROUTES.WORKSPACE_ACCOUNTING_CARD_RECONCILIATION.getRoute(policyID, connection)}/${DYNAMIC_ROUTES.POLICY_ACCOUNTING_XERO_AUTO_SYNC.path}`;
                break;
            case CONST.POLICY.CONNECTIONS.ROUTE.NETSUITE:
                accountingAdvancedSettingsLink = `${environmentURL}/${ROUTES.WORKSPACE_ACCOUNTING_CARD_RECONCILIATION.getRoute(policyID, connection)}/${DYNAMIC_ROUTES.NETSUITE_AUTO_SYNC.path}`;
                break;
            case CONST.POLICY.CONNECTIONS.ROUTE.SAGE_INTACCT:
                accountingAdvancedSettingsLink = `${environmentURL}/${ROUTES.POLICY_ACCOUNTING_CARD_RECONCILIATION_SAGE_INTACCT_AUTO_SYNC.getRoute(policyID)}`;
                break;
            default:
                accountingAdvancedSettingsLink = '';
                break;
        }
    }

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.ACCOUNTING}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
            shouldBeBlocked={!shouldShow}
        >
            <ScreenWrapper
                shouldEnableMaxHeight
                testID="CardReconciliationPage"
            >
                <HeaderWithBackButtonAndTitle title={translate('workspace.accounting.cardReconciliation')} />
                <ScrollView
                    contentContainerStyle={styles.pb5}
                    addBottomSafeAreaPadding
                >
                    {shouldShowFeedSelector && (
                        <View style={[styles.ph5, styles.pb3]}>
                            <FeedSelector
                                onFeedSelect={() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_ACCOUNTING_RECONCILIATION_SELECT_FEED.path))}
                                CardFeedIcon={
                                    <CardFeedIcon
                                        isExpensifyCardFeed
                                        iconProps={{
                                            height: variables.cardIconHeight,
                                            width: variables.cardIconWidth,
                                            additionalStyles: styles.cardIcon,
                                        }}
                                    />
                                }
                                feedName={translate('workspace.common.expensifyCard')}
                                supportingText={selectedFeedName}
                            />
                            <View style={[styles.renderHTML, styles.pt3]}>
                                <RenderHTML html={translate('workspace.accounting.continuousReconciliationFeedSelection')} />
                            </View>
                        </View>
                    )}
                    <ToggleSettingOptionRow
                        key={translate('workspace.accounting.continuousReconciliation')}
                        title={translate('workspace.accounting.continuousReconciliation')}
                        subtitle={translate('workspace.accounting.saveHoursOnReconciliation')}
                        shouldPlaceSubtitleBelowSwitch
                        switchAccessibilityLabel={translate('workspace.accounting.continuousReconciliation')}
                        switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.CONTINUOUS_RECONCILIATION_SWITCH}
                        disabled={!autoSync || (!continuousReconciliation && isSageIntacctMissingRequiredSelection)}
                        isActive={!!continuousReconciliation}
                        onToggle={toggleReconciliation}
                        wrapperStyle={styles.ph5}
                        pendingAction={continuousReconciliationPendingAction}
                    />
                    {!autoSync && (
                        <View style={[styles.renderHTML, styles.ph5, styles.mt2]}>
                            <RenderHTML
                                html={translate(
                                    'workspace.accounting.enableContinuousReconciliation',
                                    accountingAdvancedSettingsLink,
                                    getAccountingIntegrationDisplayName(policy, connectionName, translate),
                                )}
                            />
                        </View>
                    )}
                    {isSageIntacct && (
                        <View style={styles.mt5}>
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.CARD_RECONCILIATION_CHARGE_CARD}
                                name={translate('workspace.sageIntacct.reconciliation.chargeCard')}
                                value={resolvedSageIntacctCard?.name}
                                onPress={() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_ACCOUNTING_RECONCILIATION_CHARGE_CARD_SELECT.path))}
                            />
                            {!!resolvedSageIntacctLiabilityAccount && (
                                <FormHelpMessage
                                    isError={false}
                                    shouldShowRedDotIndicator={false}
                                    message={translate('workspace.sageIntacct.reconciliation.liabilityAccountSubtitle', resolvedSageIntacctLiabilityAccount)}
                                    style={[styles.mt0, styles.mb0, styles.ph5, styles.pb2]}
                                />
                            )}
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.CARD_RECONCILIATION_JOURNAL}
                                name={translate('workspace.sageIntacct.reconciliation.journal')}
                                value={formatSageIntacctJournalLabel(resolvedSageIntacctJournal)}
                                onPress={() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.POLICY_ACCOUNTING_SAGE_INTACCT_RECONCILIATION_JOURNAL_SELECT.path))}
                            />
                            {!!resolvedSageIntacctJournal && (
                                <FormHelpMessage
                                    isError={false}
                                    shouldShowRedDotIndicator={false}
                                    message={getSageIntacctJournalBookLabel(resolvedSageIntacctJournal.value, translate)}
                                    style={[styles.mt0, styles.mb0, styles.ph5, styles.pb2]}
                                />
                            )}
                            {isSageIntacctMissingRequiredSelection && !continuousReconciliation && (
                                <FormHelpMessage
                                    isError={false}
                                    shouldShowRedDotIndicator={false}
                                    message={translate('workspace.sageIntacct.reconciliation.requireChargeCardAndJournal')}
                                    style={[styles.mt1, styles.mb0, styles.ph5, styles.pb2]}
                                />
                            )}
                        </View>
                    )}
                    <OfflineWithFeedback pendingAction={continuousReconciliationPendingAction}>
                        {!!paymentBankAccountID && !!continuousReconciliation && (
                            <View style={isSageIntacct ? undefined : styles.mt5}>
                                <MenuItemField
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.CARD_RECONCILIATION_ACCOUNT}
                                    name={translate('workspace.accounting.reconciliationAccount')}
                                    value={bankAccountTitle}
                                    onPress={() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_ACCOUNTING_RECONCILIATION_ACCOUNT_SETTINGS.path))}
                                />
                            </View>
                        )}
                    </OfflineWithFeedback>
                </ScrollView>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default withPolicyConnections(CardReconciliationPage);
