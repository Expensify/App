/**
 * Sync switch and account settings for one UK/EU Expensify Card settlement currency.
 */
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';

import useExpensifyCardProgramFeeds from '@hooks/useExpensifyCardProgramFeeds';
import useLocalize from '@hooks/useLocalize';
import usePolicy from '@hooks/usePolicy';
import useThemeStyles from '@hooks/useThemeStyles';

import {getSettlementStreamAccountOptions, getSettlementStreamFeedbackKey, getSettlementStreamKey, isUKEUExpensifyCardSettlementStreamAvailable} from '@libs/AccountingSettlementStreamUtils';
import {clearCampfireErrorField, updateCampfireSettlementStreamEnabled} from '@libs/actions/connections/Campfire';
import {clearDualEntryErrorField, updateDualEntrySettlementStreamEnabled} from '@libs/actions/connections/DualEntry';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {areSettingsInErrorFields, settingsPendingAction} from '@libs/PolicyUtils';

import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {SettlementStreamConnectionName, SettlementStreamCurrency} from '@src/types/onyx/Policy';

import React from 'react';
import {View} from 'react-native';

type SettlementStreamSectionProps = {
    policyID: string;
    connectionName: SettlementStreamConnectionName;

    /** The section renders nothing unless the workspace's UK/EU card program can settle in this currency or the stream is still on */
    currency: SettlementStreamCurrency;
};

function SettlementStreamSection({policyID, currency, connectionName}: SettlementStreamSectionProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const policy = usePolicy(policyID);
    const allCardSettings = useExpensifyCardProgramFeeds(policyID);
    const config = policy?.connections?.[connectionName]?.config;
    const streamKey = getSettlementStreamKey(currency);
    const stream = config?.sync?.settlementStreams?.[streamKey];
    if (!isUKEUExpensifyCardSettlementStreamAvailable(policy?.areExpensifyCardsEnabled, allCardSettings, stream?.enabled, currency)) {
        return null;
    }

    const isCampfire = connectionName === CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE;
    const sentryLabels = isCampfire ? CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.CAMPFIRE : CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.DUAL_ENTRY;
    const accountRoute = isCampfire ? ROUTES.POLICY_ACCOUNTING_CAMPFIRE_SETTLEMENT_STREAM_ACCOUNT : ROUTES.POLICY_ACCOUNTING_DUALENTRY_SETTLEMENT_STREAM_ACCOUNT;
    const updateEnabled = isCampfire ? updateCampfireSettlementStreamEnabled : updateDualEntrySettlementStreamEnabled;
    const clearErrorField = isCampfire ? clearCampfireErrorField : clearDualEntryErrorField;
    const isEnabled = stream?.enabled ?? false;
    const connectionData = policy?.connections?.[connectionName]?.data;
    const accounts = connectionData?.accounts;
    const bankAccount = accounts?.find((account) => account.id === stream?.bankAccountID);
    const cardAccount = accounts?.find((account) => account.id === stream?.cardAccountID);
    const enabledFeedbackKey = getSettlementStreamFeedbackKey(streamKey, CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.ENABLED);
    const bankAccountFeedbackKey = getSettlementStreamFeedbackKey(streamKey, CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID);
    const cardAccountFeedbackKey = getSettlementStreamFeedbackKey(streamKey, CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.CARD_ACCOUNT_ID);

    // The backend refuses to turn a stream on unless both selected accounts are active and valid for this currency
    const hasEligibleAccounts =
        !isEnabled &&
        !!stream?.bankAccountID &&
        !!stream?.cardAccountID &&
        getSettlementStreamAccountOptions(CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID, currency, config, connectionData).some(
            (account) => account.id === stream.bankAccountID,
        ) &&
        getSettlementStreamAccountOptions(CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.CARD_ACCOUNT_ID, currency, config, connectionData).some(
            (account) => account.id === stream.cardAccountID,
        );
    const isLocked = !isEnabled && !hasEligibleAccounts;

    return (
        <>
            <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
            <ToggleSettingOptionRow
                title={translate(`workspace.${connectionName}.settlementStream.sync`, currency)}
                subtitle={
                    isLocked ? translate(`workspace.${connectionName}.settlementStream.selectAccountsFirst`) : translate(`workspace.${connectionName}.settlementStream.description`, currency)
                }
                switchAccessibilityLabel={translate(`workspace.${connectionName}.settlementStream.sync`, currency)}
                switchSentryLabel={sentryLabels.SETTLEMENT_STREAM_SWITCH[currency]}
                shouldPlaceSubtitleBelowSwitch
                wrapperStyle={[styles.mv3, styles.mh5]}
                isActive={isEnabled}
                disabled={isLocked}
                showLockIcon={isLocked}
                onToggle={() => updateEnabled(policyID, streamKey, !isEnabled, isEnabled)}
                pendingAction={settingsPendingAction([enabledFeedbackKey], config?.pendingFields)}
                errors={getLatestErrorField(config ?? {}, enabledFeedbackKey)}
                onCloseError={() => clearErrorField(policyID, enabledFeedbackKey)}
            />
            <OfflineWithFeedback pendingAction={settingsPendingAction([bankAccountFeedbackKey], config?.pendingFields)}>
                <MenuItemField
                    sentryLabel={sentryLabels.SETTLEMENT_STREAM_BANK_ACCOUNT[currency]}
                    name={translate(`workspace.${connectionName}.settlementStream.bankAccount.label`, currency)}
                    onPress={() => Navigation.navigate(accountRoute.getRoute(policyID, currency, CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID))}
                    value={bankAccount ? `${bankAccount.id} ${bankAccount.name}` : undefined}
                >
                    {areSettingsInErrorFields([bankAccountFeedbackKey], config?.errorFields) && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                </MenuItemField>
            </OfflineWithFeedback>
            <OfflineWithFeedback pendingAction={settingsPendingAction([cardAccountFeedbackKey], config?.pendingFields)}>
                <MenuItemField
                    sentryLabel={sentryLabels.SETTLEMENT_STREAM_CARD_ACCOUNT[currency]}
                    name={translate(`workspace.${connectionName}.settlementStream.cardAccount.label`, currency)}
                    onPress={() => Navigation.navigate(accountRoute.getRoute(policyID, currency, CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.CARD_ACCOUNT_ID))}
                    value={cardAccount ? `${cardAccount.id} ${cardAccount.name}` : undefined}
                >
                    {areSettingsInErrorFields([cardAccountFeedbackKey], config?.errorFields) && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                </MenuItemField>
            </OfflineWithFeedback>
        </>
    );
}

export default SettlementStreamSection;
