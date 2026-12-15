/**
 * Picker for one of the two accounts of a UK/EU Expensify Card settlement stream in Campfire:
 * the bank account settlements are paid from, or the account that tracks the Expensify Card balance.
 */
import BlockingView from '@components/BlockingViews/BlockingView';
import type {ListItem} from '@components/SelectionList/types';
import SelectionScreen from '@components/SelectionScreen';
import Text from '@components/Text';

import useExpensifyCardFeeds from '@hooks/useExpensifyCardFeeds';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useSelectionListSearch from '@hooks/useSelectionListSearch';
import useThemeStyles from '@hooks/useThemeStyles';

import {isUKEUExpensifyCardSettlementStreamAvailable} from '@libs/AccountingSettlementStreamUtils';
import {clearCampfireErrorField, updateCampfireSettlementStreamBankAccount, updateCampfireSettlementStreamCardAccount} from '@libs/actions/connections/Campfire';
import {
    getCampfireSettlementStreamAccountOptions,
    getCampfireSettlementStreamFeedbackKey,
    getCampfireSettlementStreamKey,
    isCampfireSettlementStreamAccountSetting,
    isCampfireSettlementStreamCurrency,
} from '@libs/CampfireUtils';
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
import type SCREENS from '@src/SCREENS';
import type {CampfireAccount} from '@src/types/onyx/Policy';

import React from 'react';
import {View} from 'react-native';

type AccountListItem = ListItem & {
    value: CampfireAccount['id'];
};

type CampfireSettlementStreamAccountPageProps = WithPolicyConnectionsProps &
    PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_SETTLEMENT_STREAM_ACCOUNT>;

function CampfireSettlementStreamAccountPage({
    policy,
    route: {
        params: {currency, setting},
    },
}: CampfireSettlementStreamAccountPageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['Telescope']);
    const policyID = policy?.id;
    const campfireConfig = policy?.connections?.campfire?.config;
    const campfireData = policy?.connections?.campfire?.data;
    const backPath = policyID ? ROUTES.POLICY_ACCOUNTING_CAMPFIRE_ADVANCED.getRoute(policyID) : undefined;

    // The currency and the setting come from the URL, so a link with anything else shows the not found page
    const streamCurrency = isCampfireSettlementStreamCurrency(currency) ? currency : undefined;
    const accountSetting = isCampfireSettlementStreamAccountSetting(setting) ? setting : undefined;
    const streamKey = streamCurrency ? getCampfireSettlementStreamKey(streamCurrency) : undefined;
    const isBankAccountSetting = accountSetting === CONST.CAMPFIRE_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID;
    const stream = streamKey ? campfireConfig?.sync?.settlementStreams?.[streamKey] : undefined;
    const selectedAccountID = isBankAccountSetting ? stream?.bankAccountID : stream?.cardAccountID;

    // A link to a stream the workspace can't set up is blocked the same way the advanced page hides its section
    const allCardSettings = useExpensifyCardFeeds(policyID);
    const isStreamAvailable = !!streamCurrency && isUKEUExpensifyCardSettlementStreamAvailable(policy?.areExpensifyCardsEnabled, allCardSettings, stream?.enabled, streamCurrency);
    const feedbackKey = streamKey && accountSetting ? getCampfireSettlementStreamFeedbackKey(streamKey, accountSetting) : undefined;

    const accountOptions: AccountListItem[] =
        streamCurrency && accountSetting
            ? getCampfireSettlementStreamAccountOptions(accountSetting, streamCurrency, campfireConfig, campfireData).map((account) => ({
                  value: account.id,
                  text: `${account.id} ${account.name}`,
                  keyForList: account.id,
                  isSelected: selectedAccountID === account.id,
              }))
            : [];
    const {filteredData, textInputOptions, pinnedValues} = useSelectionListSearch(accountOptions);

    // With only two eligible accounts, admins must clear one before they can swap them. An enabled stream needs both accounts.
    const canClearAccount = accountSetting && selectedAccountID && !stream?.enabled;
    const firstValue = filteredData.at(0)?.value;
    const isSelectionPinnedToTop = firstValue !== undefined && pinnedValues.includes(firstValue);
    const data = canClearAccount ? withClearRow(filteredData, {value: '', text: translate('common.none'), keyForList: ''}, isSelectionPinnedToTop) : filteredData;

    const title = isBankAccountSetting ? 'workspace.campfire.settlementStream.bankAccount.label' : 'workspace.campfire.settlementStream.cardAccount.label';
    const description = isBankAccountSetting ? 'workspace.campfire.settlementStream.bankAccount.description' : 'workspace.campfire.settlementStream.cardAccount.description';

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
            title={translate('workspace.campfire.noAccountsFound')}
            subtitle={translate('workspace.campfire.noAccountsFoundDescription')}
            containerStyle={styles.pb10}
        />
    );

    const setStreamAccount = (item: AccountListItem) => {
        if (item.value !== selectedAccountID && policyID && streamKey) {
            if (isBankAccountSetting) {
                updateCampfireSettlementStreamBankAccount(policyID, streamKey, item.value, selectedAccountID);
            } else {
                updateCampfireSettlementStreamCardAccount(policyID, streamKey, item.value, selectedAccountID);
            }
        }
        Navigation.goBack(backPath);
    };

    return (
        <SelectionScreen
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            shouldBeBlocked={!isStreamAvailable || !accountSetting}
            displayName="CampfireSettlementStreamAccountPage"
            headerTitleAlreadyTranslated={streamCurrency ? translate(title, streamCurrency) : ''}
            data={data}
            textInputOptions={textInputOptions}
            headerContent={headerContent}
            listEmptyContent={listEmptyContent}
            onSelectRow={setStreamAccount}
            shouldSingleExecuteRowSelect
            initiallyFocusedOptionKey={selectedAccountID}
            onBackButtonPress={() => Navigation.goBack(backPath)}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE}
            pendingAction={feedbackKey ? settingsPendingAction([feedbackKey], campfireConfig?.pendingFields) : undefined}
            errors={feedbackKey ? getLatestErrorField(campfireConfig, feedbackKey) : undefined}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={() => policyID && feedbackKey && clearCampfireErrorField(policyID, feedbackKey)}
        />
    );
}

export default withPolicyConnections(CampfireSettlementStreamAccountPage);
