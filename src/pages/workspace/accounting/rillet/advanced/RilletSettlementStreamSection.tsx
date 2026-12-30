/**
 * Settings of one UK/EU Expensify Card settlement stream on the Rillet advanced page:
 * the sync switch and the bank account the stream's settlements are booked against.
 */
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import Switch from '@components/Switch';
import Text from '@components/Text';

import useCanConfigureRilletSettlementStream from '@hooks/useCanConfigureRilletSettlementStream';
import useLocalize from '@hooks/useLocalize';
import usePolicy from '@hooks/usePolicy';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearRilletErrorField, updateRilletSettlementStreamEnabled} from '@libs/actions/connections/Rillet';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {areSettingsInErrorFields, settingsPendingAction} from '@libs/PolicyUtils';
import {formatRilletBankAccountLabel, getRilletSettlementStreamBankAccountOptions, getRilletSettlementStreamFeedbackKey, getRilletSettlementStreamKey} from '@libs/RilletUtils';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {RilletSettlementStreamCurrency} from '@src/types/onyx/Policy';

import React from 'react';
import {View} from 'react-native';

type RilletSettlementStreamSectionProps = {
    policyID: string;

    /** The section renders nothing unless the workspace's UK/EU card program can settle in this currency or the stream is still on */
    currency: RilletSettlementStreamCurrency;
};

function RilletSettlementStreamSection({policyID, currency}: RilletSettlementStreamSectionProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const policy = usePolicy(policyID);
    const canConfigureStream = useCanConfigureRilletSettlementStream(policy, currency);
    const rilletConfig = policy?.connections?.rillet?.config;
    const streamKey = getRilletSettlementStreamKey(currency);
    const stream = rilletConfig?.sync?.settlementStreams?.[streamKey];
    const isEnabled = stream?.enabled ?? false;

    // Keep the switch available so admins can turn off sync after the card program changes.
    if (!canConfigureStream && !isEnabled) {
        return null;
    }

    const rilletData = policy?.connections?.rillet?.data;
    const bankAccount = stream?.bankAccountID ? rilletData?.bankAccounts?.find((account) => account.id === stream.bankAccountID) : undefined;
    const enabledFeedbackKey = getRilletSettlementStreamFeedbackKey(streamKey, CONST.RILLET_SETTLEMENT_STREAM_SETTING.ENABLED);
    const bankAccountFeedbackKey = getRilletSettlementStreamFeedbackKey(streamKey, CONST.RILLET_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID);

    // The backend refuses to turn a stream on unless its bank account is active and matches this currency
    const isLocked = !isEnabled && (!stream?.bankAccountID || !getRilletSettlementStreamBankAccountOptions(currency, rilletData).some((account) => account.id === stream.bankAccountID));
    const title = translate('workspace.rillet.settlementStream.sync', currency);
    let subtitle: string;
    if (!isLocked) {
        subtitle = canConfigureStream ? translate('workspace.rillet.settlementStream.description', currency) : '';
    } else if (stream?.bankAccountID) {
        subtitle = translate('workspace.rillet.settlementStream.selectActiveAccount', currency);
    } else {
        subtitle = translate('workspace.rillet.settlementStream.selectAccountFirst');
    }

    return (
        <>
            <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
            <OfflineWithFeedback
                pendingAction={settingsPendingAction([enabledFeedbackKey], rilletConfig?.pendingFields)}
                errors={getLatestErrorField(rilletConfig ?? {}, enabledFeedbackKey)}
                errorRowStyles={[styles.mt2]}
                style={[styles.mv3, styles.mh5]}
                onClose={() => clearRilletErrorField(policyID, enabledFeedbackKey)}
            >
                <View style={[styles.flexRow, styles.alignItemsCenter, styles.justifyContentBetween, styles.mnh40]}>
                    <Text style={[styles.textNormal, styles.lh20, styles.textAlignVerticalCenter, styles.flex1, styles.mr6]}>{title}</Text>
                    <Switch
                        accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.RILLET.SETTLEMENT_STREAM_SWITCH[currency]}
                        isOn={isEnabled}
                        disabled={isLocked}
                        showLockIcon={isLocked}
                        onToggle={() => updateRilletSettlementStreamEnabled(policyID, streamKey, !isEnabled, isEnabled)}
                    />
                </View>
                {/* Hidden from screen readers because the switch accessibilityLabel already announces the subtitle; accessible covers native and aria-hidden covers web */}
                {!!subtitle && (
                    <Text
                        style={[styles.mutedNormalTextLabel, styles.mt3]}
                        accessible={false}
                        aria-hidden
                    >
                        {subtitle}
                    </Text>
                )}
            </OfflineWithFeedback>
            {canConfigureStream && (
                <OfflineWithFeedback pendingAction={settingsPendingAction([bankAccountFeedbackKey], rilletConfig?.pendingFields)}>
                    <MenuItemField
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.RILLET.SETTLEMENT_STREAM_BANK_ACCOUNT[currency]}
                        name={translate('workspace.rillet.settlementStream.bankAccount.label', currency)}
                        onPress={() => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_RILLET_SETTLEMENT_STREAM_ACCOUNT.getRoute(policyID, currency))}
                        value={bankAccount ? formatRilletBankAccountLabel(bankAccount) : undefined}
                    >
                        {areSettingsInErrorFields([bankAccountFeedbackKey], rilletConfig?.errorFields) && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                    </MenuItemField>
                </OfflineWithFeedback>
            )}
        </>
    );
}

export default RilletSettlementStreamSection;
