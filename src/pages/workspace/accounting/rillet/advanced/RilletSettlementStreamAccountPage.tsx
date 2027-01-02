/**
 * Picker for the bank account of a UK/EU Expensify Card settlement stream in Rillet.
 */
import BlockingView from '@components/BlockingViews/BlockingView';
import ErrorMessageRow from '@components/ErrorMessageRow';
import Header from '@components/Header';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import type {ListItem} from '@components/SelectionList/types';
import Text from '@components/Text';

import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import useCanConfigureRilletSettlementStream from '@hooks/useCanConfigureRilletSettlementStream';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useSelectionListSearch from '@hooks/useSelectionListSearch';
import useShouldFooterBeInsideList from '@hooks/useShouldFooterBeInsideList';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearRilletErrorField, updateRilletSettlementStreamBankAccount} from '@libs/actions/connections/Rillet';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {settingsPendingAction} from '@libs/PolicyUtils';
import {
    formatRilletBankAccountLabel,
    getRilletSettlementStreamBankAccountOptions,
    getRilletSettlementStreamFeedbackKey,
    getRilletSettlementStreamKey,
    isRilletSettlementStreamCurrency,
} from '@libs/RilletUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {RilletBankAccount} from '@src/types/onyx/Policy';

import isEmpty from 'lodash/isEmpty';
import React from 'react';
import {View} from 'react-native';

type BankAccountListItem = ListItem & {
    value: RilletBankAccount['id'];
};

type RilletSettlementStreamAccountPageProps = WithPolicyConnectionsProps &
    PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.RILLET_SETTLEMENT_STREAM_ACCOUNT>;

function RilletSettlementStreamAccountPage({
    policy,
    route: {
        params: {currency},
    },
}: RilletSettlementStreamAccountPageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['Telescope']);
    const shouldFooterBeInsideList = useShouldFooterBeInsideList();
    const policyID = policy?.id;
    const rilletConnection = policy?.connections?.rillet;
    const rilletConfig = rilletConnection?.config;
    const rilletData = rilletConnection?.data;
    const isConnectionEmpty = isEmpty(rilletConnection);
    const backPath = policyID ? ROUTES.POLICY_ACCOUNTING_RILLET_ADVANCED.getRoute(policyID) : undefined;

    // The currency comes from the URL, so a link with anything else shows the not found page
    const streamCurrency = isRilletSettlementStreamCurrency(currency) ? currency : undefined;
    const streamKey = streamCurrency ? getRilletSettlementStreamKey(streamCurrency) : undefined;
    const stream = streamKey ? rilletConfig?.sync?.settlementStreams?.[streamKey] : undefined;
    const selectedBankAccountID = stream?.bankAccountID;

    const canConfigureStream = useCanConfigureRilletSettlementStream(policy, streamCurrency);
    const feedbackKey = streamKey ? getRilletSettlementStreamFeedbackKey(streamKey, CONST.RILLET_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID) : undefined;

    const data: BankAccountListItem[] =
        canConfigureStream && streamCurrency
            ? getRilletSettlementStreamBankAccountOptions(streamCurrency, rilletData).map((bankAccount) => ({
                  value: bankAccount.id,
                  text: formatRilletBankAccountLabel(bankAccount),
                  keyForList: bankAccount.id,
                  isSelected: selectedBankAccountID === bankAccount.id,
              }))
            : [];
    const {filteredData, textInputOptions} = useSelectionListSearch(data);
    // When search is shown, useSelectionListSearch pins the selected option to the top, so we skip scrolling to it on mount and let clearing the search return to the top
    const isSearchableList = !!textInputOptions?.label;

    const setStreamBankAccount = (item: BankAccountListItem) => {
        if (item.value !== selectedBankAccountID && policyID && streamKey) {
            updateRilletSettlementStreamBankAccount(policyID, streamKey, item.value, selectedBankAccountID);
        }
        Navigation.goBack(backPath);
    };

    const draft = useAccountingSelectionDraft(filteredData, setStreamBankAccount, data);

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            shouldBeBlocked={isConnectionEmpty || !canConfigureStream}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                testID="RilletSettlementStreamAccountPage"
            >
                <Header>
                    <Header.BackButton onPress={() => Navigation.goBack(backPath)} />
                    <Header.Title title={streamCurrency ? translate('workspace.rillet.settlementStream.bankAccount.label', streamCurrency) : ''} />
                </Header>
                <View>
                    <Text style={[styles.ph5, styles.pb5]}>{streamCurrency ? translate('workspace.rillet.settlementStream.bankAccount.description', streamCurrency) : ''}</Text>
                </View>
                <OfflineWithFeedback
                    pendingAction={feedbackKey ? settingsPendingAction([feedbackKey], rilletConfig?.pendingFields) : undefined}
                    style={[styles.flex1]}
                    contentContainerStyle={[styles.flex1]}
                    shouldDisableOpacity={!filteredData.length}
                >
                    <SelectionList
                        data={draft.data}
                        ListItem={SingleSelectListItem}
                        onSelectRow={draft.selectRow}
                        confirmButtonOptions={draft.confirmButtonOptions}
                        shouldFooterBeInsideList={shouldFooterBeInsideList}
                        showScrollIndicator
                        shouldShowTooltips={false}
                        initiallyFocusedItemKey={selectedBankAccountID}
                        textInputOptions={textInputOptions}
                        listEmptyContent={
                            <BlockingView
                                icon={illustrations.Telescope}
                                iconWidth={variables.emptyListIconWidth}
                                iconHeight={variables.emptyListIconHeight}
                                title={translate('workspace.rillet.noBankAccountsFound')}
                                subtitle={translate('workspace.rillet.noBankAccountsFoundDescription')}
                                containerStyle={styles.pb10}
                            />
                        }
                        shouldUpdateFocusedIndex={isSearchableList}
                        shouldScrollToFocusedIndexOnMount={!isSearchableList}
                        disableMaintainingScrollPosition={isSearchableList}
                        alternateNumberOfSupportedLines={2}
                        addBottomSafeAreaPadding
                    >
                        <ErrorMessageRow
                            errors={feedbackKey ? getLatestErrorField(rilletConfig, feedbackKey) : undefined}
                            errorRowStyles={[styles.ph5, styles.pv3]}
                            onDismiss={() => policyID && feedbackKey && clearRilletErrorField(policyID, feedbackKey)}
                        />
                    </SelectionList>
                </OfflineWithFeedback>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default withPolicyConnections(RilletSettlementStreamAccountPage);
