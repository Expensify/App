import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';

import useConfirmModal from '@hooks/useConfirmModal';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';
import useVerifyDomainForPreferredWorkspace from '@hooks/useVerifyDomainForPreferredWorkspace';

import Navigation from '@navigation/Navigation';

import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import {clearDomainSecurityGroupSettingError, updateDomainSecurityGroup} from '@userActions/Domain';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import {domainSecurityGroupSettingErrorsSelector, domainSecurityGroupSettingPendingActionSelector, selectGroupByID} from '@selectors/Domain';
import {createAdminPoliciesSelector, policyNameSelector} from '@selectors/Policy';
import React from 'react';
import {View} from 'react-native';

type PreferredWorkspaceToggleProps = {
    domainAccountID: number;

    /** The ID of the security group */
    groupID: string;
};

function PreferredWorkspaceToggle({domainAccountID, groupID}: PreferredWorkspaceToggleProps) {
    const styles = useThemeStyles();
    const {translate, localeCompare} = useLocalize();
    const {showConfirmModal} = useConfirmModal();
    const {isDomainValidated, showVerifyDomainModal} = useVerifyDomainForPreferredWorkspace(domainAccountID);

    const [group] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {
        selector: selectGroupByID(groupID),
    });

    const [adminPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: createAdminPoliciesSelector()});
    const firstAdminPolicy = Object.values(adminPolicies ?? {})
        .sort((a, b) => localeCompare(a?.created ?? '', b?.created ?? ''))
        .at(0);
    const hasAdminPolicies = !!firstAdminPolicy;

    const isEnabled = !!group?.enableRestrictedPrimaryPolicy;
    const preferredPolicyID = group?.restrictedPrimaryPolicyID;

    // When the requester is not a member of the preferred policy, BE adds a minimal {avatarURL, id, name} policy Onyx data for the policy to the policy collection, so this resolves to the configured workspace's name even for domain admins without access to that policy.
    const [preferredPolicyName] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${preferredPolicyID}`, {selector: policyNameSelector});
    const preferredWorkspaceName = preferredPolicyName ?? firstAdminPolicy?.name;

    const [enableRestrictedPrimaryPolicyPendingAction] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, {
        selector: domainSecurityGroupSettingPendingActionSelector('enableRestrictedPrimaryPolicy', groupID),
    });
    const [enableRestrictedPrimaryPolicyErrors] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
        selector: domainSecurityGroupSettingErrorsSelector('enableRestrictedPrimaryPolicyErrors', groupID),
    });

    const [restrictedPrimaryPolicyIDPendingAction] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, {
        selector: domainSecurityGroupSettingPendingActionSelector('restrictedPrimaryPolicyID', groupID),
    });
    const [restrictedPrimaryPolicyIDErrors] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
        selector: domainSecurityGroupSettingErrorsSelector('restrictedPrimaryPolicyIDErrors', groupID),
    });

    return (
        <>
            <View style={styles.mv3}>
                <ToggleSettingOptionRow
                    title={translate('domain.groups.preferredWorkspace')}
                    subtitle={translate('domain.groups.preferredWorkspaceDescription', isEnabled)}
                    switchAccessibilityLabel={translate('domain.groups.preferredWorkspace')}
                    switchSentryLabel={CONST.SENTRY_LABEL.DOMAIN.GROUPS.PREFERRED_WORKSPACE_SWITCH}
                    shouldPlaceSubtitleBelowSwitch
                    isActive={isEnabled}
                    // An enabled toggle stays usable, so the admin can still turn it off after the domain or its workspaces change.
                    disabled={(!isDomainValidated || !hasAdminPolicies) && !isEnabled}
                    disabledAction={() => {
                        if (!isDomainValidated) {
                            showVerifyDomainModal();
                            return;
                        }
                        showConfirmModal({
                            title: translate('workspace.distanceRates.oopsNotSoFast'),
                            prompt: translate('domain.groups.noWorkspacesMessage'),
                            confirmText: translate('common.buttonConfirm'),
                            shouldShowCancelButton: false,
                        });
                    }}
                    onToggle={(enabled) => {
                        if (!group?.name) {
                            return;
                        }
                        updateDomainSecurityGroup(
                            domainAccountID,
                            groupID,
                            group,
                            {
                                enableRestrictedPrimaryPolicy: enabled,
                                ...(enabled &&
                                    !preferredPolicyID &&
                                    firstAdminPolicy?.id && {
                                        restrictedPrimaryPolicyID: firstAdminPolicy?.id,
                                    }),
                                ...(!enabled &&
                                    group?.overridePreferredPolicyWithCardPolicy && {
                                        overridePreferredPolicyWithCardPolicy: false,
                                    }),
                            },
                            'enableRestrictedPrimaryPolicy',
                        );
                    }}
                    wrapperStyle={[styles.ph5]}
                    pendingAction={enableRestrictedPrimaryPolicyPendingAction}
                    errors={enableRestrictedPrimaryPolicyErrors}
                    onCloseError={() => clearDomainSecurityGroupSettingError(domainAccountID, groupID, 'enableRestrictedPrimaryPolicyErrors')}
                />
            </View>
            {(hasAdminPolicies || !!preferredPolicyName) && (
                <OfflineWithFeedback
                    pendingAction={restrictedPrimaryPolicyIDPendingAction}
                    errors={restrictedPrimaryPolicyIDErrors}
                    onClose={() => clearDomainSecurityGroupSettingError(domainAccountID, groupID, 'restrictedPrimaryPolicyIDErrors')}
                    errorRowStyles={[styles.mh5]}
                >
                    <MenuItemField
                        sentryLabel={CONST.SENTRY_LABEL.DOMAIN.GROUPS.PREFERRED_WORKSPACE}
                        name={translate('domain.groups.preferredWorkspace')}
                        onPress={() => {
                            if (!isDomainValidated) {
                                showVerifyDomainModal();
                                return;
                            }
                            Navigation.navigate(ROUTES.DOMAIN_SECURITY_GROUPS_PREFERRED_WORKSPACE.getRoute(domainAccountID, groupID));
                        }}
                        linkRoute={isDomainValidated ? ROUTES.DOMAIN_SECURITY_GROUPS_PREFERRED_WORKSPACE.getRoute(domainAccountID, groupID) : undefined}
                        isDisabled={!isEnabled || (!hasAdminPolicies && !!preferredPolicyName)}
                        value={preferredWorkspaceName}
                    />
                </OfflineWithFeedback>
            )}
        </>
    );
}

export default PreferredWorkspaceToggle;
