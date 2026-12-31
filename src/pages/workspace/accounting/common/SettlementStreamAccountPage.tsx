/**
 * Selects the settlement bank or card balance account for a UK/EU Expensify Card stream.
 */
import BlockingView from '@components/BlockingViews/BlockingView';
import type {ListItem} from '@components/SelectionList/types';
import SelectionScreen from '@components/SelectionScreen';
import Text from '@components/Text';

import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import useExpensifyCardProgramFeeds from '@hooks/useExpensifyCardProgramFeeds';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useSelectionListSearch from '@hooks/useSelectionListSearch';
import useThemeStyles from '@hooks/useThemeStyles';

import {
    getSettlementStreamAccountOptions,
    getSettlementStreamFeedbackKey,
    getSettlementStreamKey,
    isSettlementStreamAccountSetting,
    isSettlementStreamCurrency,
    isUKEUExpensifyCardSettlementStreamAvailable,
} from '@libs/AccountingSettlementStreamUtils';
import {clearCampfireErrorField, updateCampfireSettlementStreamBankAccount, updateCampfireSettlementStreamCardAccount} from '@libs/actions/connections/Campfire';
import {clearDualEntryErrorField, updateDualEntrySettlementStreamBankAccount, updateDualEntrySettlementStreamCardAccount} from '@libs/actions/connections/DualEntry';
import {getLatestErrorField} from '@libs/ErrorUtils';
import {withClearRow} from '@libs/ListUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {settingsPendingAction} from '@libs/PolicyUtils';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import React from 'react';
import {View} from 'react-native';

type AccountListItem = ListItem & {
    value: string;
};

type SettlementStreamAccountPageProps = WithPolicyConnectionsProps &
    PlatformStackScreenProps<
        SettingsNavigatorParamList,
        typeof SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_SETTLEMENT_STREAM_ACCOUNT | typeof SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_SETTLEMENT_STREAM_ACCOUNT
    >;

function SettlementStreamAccountPage({
    policy,
    route: {
        name,
        params: {currency, setting},
    },
}: SettlementStreamAccountPageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['Telescope']);
    const policyID = policy?.id;
    const isCampfire = name === SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_SETTLEMENT_STREAM_ACCOUNT;
    const connectionName = isCampfire ? CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE : CONST.POLICY.CONNECTIONS.NAME.DUALENTRY;
    const advancedRoute = isCampfire ? ROUTES.POLICY_ACCOUNTING_CAMPFIRE_ADVANCED : ROUTES.POLICY_ACCOUNTING_DUALENTRY_ADVANCED;
    const clearErrorField = isCampfire ? clearCampfireErrorField : clearDualEntryErrorField;
    const config = policy?.connections?.[connectionName]?.config;
    const connectionData = policy?.connections?.[connectionName]?.data;
    const backPath = policyID ? advancedRoute.getRoute(policyID) : undefined;

    // The currency and the setting come from the URL, so a link with anything else shows the not found page
    const streamCurrency = isSettlementStreamCurrency(currency) ? currency : undefined;
    const accountSetting = isSettlementStreamAccountSetting(setting) ? setting : undefined;
    const streamKey = streamCurrency ? getSettlementStreamKey(streamCurrency) : undefined;
    const isBankAccountSetting = accountSetting === CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID;
    const stream = streamKey ? config?.sync?.settlementStreams?.[streamKey] : undefined;
    const selectedAccountID = isBankAccountSetting ? stream?.bankAccountID : stream?.cardAccountID;

    // A link to a stream the workspace can't set up is blocked the same way the advanced page hides its section
    const allCardSettings = useExpensifyCardProgramFeeds(policyID);
    const isStreamAvailable = !!streamCurrency && isUKEUExpensifyCardSettlementStreamAvailable(policy?.areExpensifyCardsEnabled, allCardSettings, stream?.enabled, streamCurrency);
    const feedbackKey = streamKey && accountSetting ? getSettlementStreamFeedbackKey(streamKey, accountSetting) : undefined;

    const accountOptions: AccountListItem[] =
        streamCurrency && accountSetting
            ? getSettlementStreamAccountOptions(accountSetting, streamCurrency, config, connectionData).map((account) => ({
                  value: account.id,
                  text: `${account.id} ${account.name}`,
                  keyForList: account.id,
                  isSelected: selectedAccountID === account.id,
              }))
            : [];
    const {filteredData, textInputOptions, pinnedValues} = useSelectionListSearch(accountOptions);

    // With only two eligible accounts, admins must clear one before they can swap them. An enabled stream needs both accounts.
    const canClearAccount = isCampfire && accountSetting && selectedAccountID && !stream?.enabled;
    const firstValue = filteredData.at(0)?.value;
    const isSelectionPinnedToTop = firstValue !== undefined && pinnedValues.includes(firstValue);
    const clearOption: AccountListItem = {value: '', text: translate('common.none'), keyForList: ''};
    const data = canClearAccount ? withClearRow(filteredData, clearOption, isSelectionPinnedToTop) : filteredData;

    const accountType = isBankAccountSetting ? 'bankAccount' : 'cardAccount';
    const title = `workspace.${connectionName}.settlementStream.${accountType}.label` as const;
    const description = `workspace.${connectionName}.settlementStream.${accountType}.description` as const;

    const headerContent = (
        <View>
            <Text style={[styles.ph5, styles.pb5]}>{streamCurrency ? translate(description, streamCurrency) : ''}</Text>
        </View>
    );

    const listEmptyContent = (
        <BlockingView
            icon={illustrations.Telescope}
            iconWidth={variables.emptyListIconWidth}
            iconHeight={variables.emptyListIconHeight}
            title={translate(`workspace.${connectionName}.noAccountsFound`)}
            subtitle={translate(`workspace.${connectionName}.noAccountsFoundDescription`)}
            containerStyle={styles.pb10}
        />
    );

    const setStreamAccount = (item: AccountListItem) => {
        if (item.value !== selectedAccountID && policyID && streamKey) {
            if (isBankAccountSetting) {
                const updateBankAccount = isCampfire ? updateCampfireSettlementStreamBankAccount : updateDualEntrySettlementStreamBankAccount;
                updateBankAccount(policyID, streamKey, item.value, selectedAccountID);
            } else {
                const updateCardAccount = isCampfire ? updateCampfireSettlementStreamCardAccount : updateDualEntrySettlementStreamCardAccount;
                updateCardAccount(policyID, streamKey, item.value, selectedAccountID);
            }
        }
        Navigation.goBack(backPath);
    };

    const allOptions = canClearAccount ? [clearOption, ...accountOptions] : accountOptions;
    const draft = useAccountingSelectionDraft(data, setStreamAccount, allOptions);

    return (
        <SelectionScreen
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            shouldBeBlocked={!isStreamAvailable || !accountSetting}
            displayName={isCampfire ? 'CampfireSettlementStreamAccountPage' : 'DualEntrySettlementStreamAccountPage'}
            headerTitleAlreadyTranslated={streamCurrency ? translate(title, streamCurrency) : ''}
            data={draft.data}
            textInputOptions={textInputOptions}
            headerContent={headerContent}
            listEmptyContent={listEmptyContent}
            onSelectRow={draft.selectRow}
            confirmButtonOptions={draft.confirmButtonOptions}
            initiallyFocusedOptionKey={selectedAccountID}
            onBackButtonPress={() => Navigation.goBack(backPath)}
            connectionName={connectionName}
            pendingAction={feedbackKey ? settingsPendingAction([feedbackKey], config?.pendingFields) : undefined}
            errors={feedbackKey ? getLatestErrorField(config, feedbackKey) : undefined}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={() => policyID && feedbackKey && clearErrorField(policyID, feedbackKey)}
        />
    );
}

export default withPolicyConnections(SettlementStreamAccountPage);
