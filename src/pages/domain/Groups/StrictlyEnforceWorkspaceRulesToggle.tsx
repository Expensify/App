import useConfirmModal from '@hooks/useConfirmModal';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {isInstantSubmitEnabled} from '@libs/PolicyUtils';

import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import {clearDomainSecurityGroupSettingError, updateDomainSecurityGroup} from '@userActions/Domain';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {domainSecurityGroupSettingErrorsSelector, domainSecurityGroupSettingPendingActionSelector, selectGroupByID} from '@selectors/Domain';
import React from 'react';
import {View} from 'react-native';

type StrictlyEnforceWorkspaceRulesToggleProps = {
    domainAccountID: number;

    /** The ID of the security group */
    groupID: string;
};

function StrictlyEnforceWorkspaceRulesToggle({domainAccountID, groupID}: StrictlyEnforceWorkspaceRulesToggleProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {showConfirmModal} = useConfirmModal();

    const [group] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {
        selector: selectGroupByID(groupID),
    });

    const preferredPolicyID = group?.restrictedPrimaryPolicyID;
    const isPreferredPolicyEnabled = !!group?.enableRestrictedPrimaryPolicy && !!preferredPolicyID;
    const [isPreferredPolicyInstantSubmit] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${preferredPolicyID}`, {selector: isInstantSubmitEnabled});

    const [enableStrictPolicyRulesPendingAction] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, {
        selector: domainSecurityGroupSettingPendingActionSelector('enableStrictPolicyRules', groupID),
    });
    const [enableStrictPolicyRulesErrors] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
        selector: domainSecurityGroupSettingErrorsSelector('enableStrictPolicyRulesErrors', groupID),
    });

    const isEnabled = !!group?.enableStrictPolicyRules;

    const isDisabled = isPreferredPolicyEnabled && !!isPreferredPolicyInstantSubmit && !isEnabled;

    return (
        <View style={styles.mv3}>
            <ToggleSettingOptionRow
                title={translate('domain.groups.strictlyEnforceWorkspaceRules')}
                subtitle={translate('domain.groups.strictlyEnforceWorkspaceRulesDescription')}
                switchAccessibilityLabel={translate('domain.groups.strictlyEnforceWorkspaceRules')}
                switchSentryLabel={CONST.SENTRY_LABEL.DOMAIN.GROUPS.STRICTLY_ENFORCE_WORKSPACE_RULES_SWITCH}
                shouldPlaceSubtitleBelowSwitch
                disabled={isDisabled}
                disabledAction={() => {
                    showConfirmModal({
                        title: translate('workspace.distanceRates.oopsNotSoFast'),
                        prompt: translate('domain.groups.strictlyEnforceWorkspaceRulesDisabledMessage'),
                        confirmText: translate('common.buttonConfirm'),
                        shouldShowCancelButton: false,
                    });
                }}
                isActive={isEnabled}
                onToggle={(enabled) => {
                    if (!group) {
                        return;
                    }
                    updateDomainSecurityGroup(domainAccountID, groupID, group, {enableStrictPolicyRules: enabled}, 'enableStrictPolicyRules');
                }}
                wrapperStyle={[styles.ph5]}
                pendingAction={enableStrictPolicyRulesPendingAction}
                errors={enableStrictPolicyRulesErrors}
                onCloseError={() => clearDomainSecurityGroupSettingError(domainAccountID, groupID, 'enableStrictPolicyRulesErrors')}
            />
        </View>
    );
}

export default StrictlyEnforceWorkspaceRulesToggle;
