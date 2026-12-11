/**
 * Import settings for COUNT: the chart of accounts always imports as categories, and each COUNT tag group imports as
 * tags only when the admin turns it on.
 */
import ConnectionLayout from '@components/ConnectionLayout';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearCountErrorField, updateCountEnableNewCategories, updateCountFieldMapping} from '@libs/actions/connections/Count';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {settingsPendingAction} from '@libs/PolicyUtils';

import withPolicyConnections from '@pages/workspace/withPolicyConnections';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {CountConnectionsConfig, CountTagGroup} from '@src/types/onyx/Policy';

import React from 'react';
import {View} from 'react-native';

type CountTagGroupRowProps = {
    policyID: string | undefined;
    tagGroup: CountTagGroup;
    countConfig: CountConnectionsConfig | undefined;
};

function CountTagGroupRow({policyID, tagGroup, countConfig}: CountTagGroupRowProps) {
    const styles = useThemeStyles();
    const mapping = countConfig?.coding?.fieldMappings?.[tagGroup.id];
    const isImported = mapping === CONST.COUNT_MAPPING_VALUE.TAG;
    const offlineFeedbackKey = `${CONST.COUNT_CONFIG.FIELD_MAPPING_PREFIX}${tagGroup.id}`;

    return (
        <ToggleSettingOptionRow
            title={tagGroup.name}
            switchAccessibilityLabel={tagGroup.name}
            switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.TAG_GROUP_SWITCH}
            shouldPlaceSubtitleBelowSwitch
            wrapperStyle={[styles.mv3, styles.mh5]}
            isActive={isImported}
            onToggle={() => policyID && updateCountFieldMapping(policyID, tagGroup.id, isImported ? CONST.COUNT_MAPPING_VALUE.NONE : CONST.COUNT_MAPPING_VALUE.TAG, mapping)}
            pendingAction={settingsPendingAction([offlineFeedbackKey], countConfig?.pendingFields)}
            errors={getLatestErrorField(countConfig ?? {}, offlineFeedbackKey)}
            onCloseError={() => policyID && clearCountErrorField(policyID, offlineFeedbackKey)}
        />
    );
}

function CountImportPage({policy}: WithPolicyConnectionsProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const policyID = policy?.id;
    const countConfig = policy?.connections?.count?.config;
    const tagGroups = policy?.connections?.count?.data?.tagGroups;
    const enableNewCategories = countConfig?.enableNewCategories ?? false;

    return (
        <ConnectionLayout
            onBackButtonPress={() => Navigation.goBack(ROUTES.WORKSPACE_CONNECTIONS_ACCOUNTING.getRoute(policyID))}
            displayName="CountImportPage"
            headerTitle="workspace.accounting.import"
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={styles.pb2}
            titleStyle={styles.ph5}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.COUNT}
            shouldBeBlocked
        >
            <View>
                <Text style={[styles.ph5, styles.pb5]}>{translate('workspace.count.importDescription')}</Text>
            </View>
            {/* The chart of accounts always imports as the workspace's categories, so this row only shows that it's on */}
            <ToggleSettingOptionRow
                title={translate('workspace.accounting.accounts')}
                subtitle={translate('workspace.count.accountTypesDescription')}
                switchAccessibilityLabel={translate('workspace.accounting.accounts')}
                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.ACCOUNTS_SWITCH}
                shouldPlaceSubtitleBelowSwitch
                wrapperStyle={[styles.mv3, styles.mh5]}
                isActive
                onToggle={() => {}}
                disabled
            />
            <ToggleSettingOptionRow
                title={translate('workspace.count.enableNewAccountsTitle')}
                subtitle={translate('workspace.count.enableNewAccountsDescription')}
                switchAccessibilityLabel={translate('workspace.count.enableNewAccountsTitle')}
                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.ENABLE_NEW_ACCOUNTS_SWITCH}
                shouldPlaceSubtitleBelowSwitch
                wrapperStyle={[styles.mv3, styles.mh5]}
                isActive={enableNewCategories}
                onToggle={() => policyID && updateCountEnableNewCategories(policyID, !enableNewCategories, enableNewCategories)}
                pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.ENABLE_NEW_CATEGORIES], countConfig?.pendingFields)}
                errors={getLatestErrorField(countConfig ?? {}, CONST.COUNT_CONFIG.ENABLE_NEW_CATEGORIES)}
                onCloseError={() => policyID && clearCountErrorField(policyID, CONST.COUNT_CONFIG.ENABLE_NEW_CATEGORIES)}
            />
            {!!tagGroups?.length && (
                <>
                    <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
                    <View style={[styles.mv3, styles.mh5]}>
                        <Text>{translate('workspace.count.tagGroupsImport')}</Text>
                    </View>
                    {tagGroups.map((tagGroup) => (
                        <CountTagGroupRow
                            key={tagGroup.id}
                            policyID={policyID}
                            tagGroup={tagGroup}
                            countConfig={countConfig}
                        />
                    ))}
                </>
            )}
        </ConnectionLayout>
    );
}

export default withPolicyConnections(CountImportPage);
