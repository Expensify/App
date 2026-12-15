/**
 * Settings of one UK/EU Expensify Card settlement stream on the Campfire advanced page:
 * the sync switch and the two accounts a settlement journal entry is posted between.
 */
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';

import useExpensifyCardFeeds from '@hooks/useExpensifyCardFeeds';
import useLocalize from '@hooks/useLocalize';
import usePolicy from '@hooks/usePolicy';
import useThemeStyles from '@hooks/useThemeStyles';

import {isUKEUExpensifyCardSettlementStreamAvailable} from '@libs/AccountingSettlementStreamUtils';
import {clearCampfireErrorField, updateCampfireSettlementStreamEnabled} from '@libs/actions/connections/Campfire';
import {getCampfireSettlementStreamAccountOptions, getCampfireSettlementStreamFeedbackKey, getCampfireSettlementStreamKey} from '@libs/CampfireUtils';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {areSettingsInErrorFields, settingsPendingAction} from '@libs/PolicyUtils';

import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {CampfireSettlementStreamCurrency} from '@src/types/onyx/Policy';

import React from 'react';
import {View} from 'react-native';

type CampfireSettlementStreamSectionProps = {
    policyID: string;

    /** The section renders nothing unless the workspace's UK/EU card program can settle in this currency or the stream is still on */
    currency: CampfireSettlementStreamCurrency;
};

function CampfireSettlementStreamSection({policyID, currency}: CampfireSettlementStreamSectionProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const policy = usePolicy(policyID);
    const allCardSettings = useExpensifyCardFeeds(policyID);
    const campfireConfig = policy?.connections?.campfire?.config;
    const streamKey = getCampfireSettlementStreamKey(currency);
    const stream = campfireConfig?.sync?.settlementStreams?.[streamKey];
    if (!isUKEUExpensifyCardSettlementStreamAvailable(policy?.areExpensifyCardsEnabled, allCardSettings, stream?.enabled, currency)) {
        return null;
    }

    const isEnabled = stream?.enabled ?? false;
    const campfireData = policy?.connections?.campfire?.data;
    const accounts = campfireData?.accounts;
    const bankAccount = accounts?.find((account) => account.id === stream?.bankAccountID);
    const cardAccount = accounts?.find((account) => account.id === stream?.cardAccountID);
    const enabledFeedbackKey = getCampfireSettlementStreamFeedbackKey(streamKey, CONST.CAMPFIRE_SETTLEMENT_STREAM_SETTING.ENABLED);
    const bankAccountFeedbackKey = getCampfireSettlementStreamFeedbackKey(streamKey, CONST.CAMPFIRE_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID);
    const cardAccountFeedbackKey = getCampfireSettlementStreamFeedbackKey(streamKey, CONST.CAMPFIRE_SETTLEMENT_STREAM_SETTING.CARD_ACCOUNT_ID);

    // The backend refuses to turn a stream on unless both selected accounts are active and valid for this currency
    const hasEligibleAccounts =
        !isEnabled &&
        !!stream?.bankAccountID &&
        !!stream?.cardAccountID &&
        getCampfireSettlementStreamAccountOptions(CONST.CAMPFIRE_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID, currency, campfireConfig, campfireData).some(
            (account) => account.id === stream.bankAccountID,
        ) &&
        getCampfireSettlementStreamAccountOptions(CONST.CAMPFIRE_SETTLEMENT_STREAM_SETTING.CARD_ACCOUNT_ID, currency, campfireConfig, campfireData).some(
            (account) => account.id === stream.cardAccountID,
        );
    const isLocked = !isEnabled && !hasEligibleAccounts;

    return (
        <>
            <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
            <ToggleSettingOptionRow
                title={translate('workspace.campfire.settlementStream.sync', currency)}
                subtitle={isLocked ? translate('workspace.campfire.settlementStream.selectAccountsFirst') : translate('workspace.campfire.settlementStream.description', currency)}
                switchAccessibilityLabel={translate('workspace.campfire.settlementStream.sync', currency)}
                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.CAMPFIRE.SETTLEMENT_STREAM_SWITCH[currency]}
                shouldPlaceSubtitleBelowSwitch
                wrapperStyle={[styles.mv3, styles.mh5]}
                isActive={isEnabled}
                disabled={isLocked}
                showLockIcon={isLocked}
                onToggle={() => updateCampfireSettlementStreamEnabled(policyID, streamKey, !isEnabled, isEnabled)}
                pendingAction={settingsPendingAction([enabledFeedbackKey], campfireConfig?.pendingFields)}
                errors={getLatestErrorField(campfireConfig ?? {}, enabledFeedbackKey)}
                onCloseError={() => clearCampfireErrorField(policyID, enabledFeedbackKey)}
            />
            <OfflineWithFeedback pendingAction={settingsPendingAction([bankAccountFeedbackKey], campfireConfig?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.CAMPFIRE.SETTLEMENT_STREAM_BANK_ACCOUNT[currency]}
                    name={translate('workspace.campfire.settlementStream.bankAccount.label', currency)}
                    onPress={() =>
                        Navigation.navigate(
                            ROUTES.POLICY_ACCOUNTING_CAMPFIRE_SETTLEMENT_STREAM_ACCOUNT.getRoute(policyID, currency, CONST.CAMPFIRE_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID),
                        )
                    }
                    value={bankAccount ? `${bankAccount.id} ${bankAccount.name}` : undefined}
                >
                    {areSettingsInErrorFields([bankAccountFeedbackKey], campfireConfig?.errorFields) && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                </MenuItemField>
            </OfflineWithFeedback>
            <OfflineWithFeedback pendingAction={settingsPendingAction([cardAccountFeedbackKey], campfireConfig?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.CAMPFIRE.SETTLEMENT_STREAM_CARD_ACCOUNT[currency]}
                    name={translate('workspace.campfire.settlementStream.cardAccount.label', currency)}
                    onPress={() =>
                        Navigation.navigate(
                            ROUTES.POLICY_ACCOUNTING_CAMPFIRE_SETTLEMENT_STREAM_ACCOUNT.getRoute(policyID, currency, CONST.CAMPFIRE_SETTLEMENT_STREAM_SETTING.CARD_ACCOUNT_ID),
                        )
                    }
                    value={cardAccount ? `${cardAccount.id} ${cardAccount.name}` : undefined}
                >
                    {areSettingsInErrorFields([cardAccountFeedbackKey], campfireConfig?.errorFields) && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                </MenuItemField>
            </OfflineWithFeedback>
        </>
    );
}

export default CampfireSettlementStreamSection;
