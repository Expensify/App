/** Account-wide waitlist signup for an integration before its accounting connector is available. */
import Button from '@components/Button';

import useConfirmModal from '@hooks/useConfirmModal';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useThemeStyles from '@hooks/useThemeStyles';

import {isATSWaitlistIntegration} from '@libs/IntegrationWaitlistUtils';
import type {WaitlistIntegration} from '@libs/IntegrationWaitlistUtils';

import {joinIntegrationWaitlist} from '@userActions/User';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React, {useEffect, useRef} from 'react';

import useIntegrationWaitlist from './useIntegrationWaitlist';

const SENTRY_LABELS = {
    [CONST.POLICY.CONNECTIONS.NAME.EXACT_ONLINE]: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.JOIN_WAITLIST.EXACT_ONLINE,
    [CONST.POLICY.CONNECTIONS.NAME.ODOO]: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.JOIN_WAITLIST.ODOO,
    greenhouse: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.JOIN_WAITLIST.GREENHOUSE,
} satisfies Record<WaitlistIntegration, string>;

type IntegrationWaitlistButtonProps = {
    integration: WaitlistIntegration;
    policy: OnyxEntry<Policy>;
};

function IntegrationWaitlistButton({integration, policy}: IntegrationWaitlistButtonProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const {showConfirmModal} = useConfirmModal();
    const icons = useMemoizedLazyExpensifyIcons(['Checkmark']);
    // Recruiting providers belong to the More features section, not Accounting
    const policyFeature = isATSWaitlistIntegration(integration) ? CONST.POLICY.POLICY_FEATURE.MORE_FEATURES : CONST.POLICY.POLICY_FEATURE.ACCOUNTING;
    const {canWrite, showReadOnlyModal} = usePolicyFeatureWriteAccess(policy, policyFeature);
    const {signupTimestamp, pendingAction, errors} = useIntegrationWaitlist(integration);
    const isJoiningWaitlist = useRef(false);

    // Queued writes finish through Onyx, including retries after the press handler has returned.
    useEffect(() => {
        if (!isJoiningWaitlist.current || pendingAction) {
            return;
        }
        if (errors) {
            isJoiningWaitlist.current = false;
            return;
        }
        if (!signupTimestamp) {
            return;
        }

        isJoiningWaitlist.current = false;
        showConfirmModal({
            title: translate('workspace.accounting.integrationWaitlist.onWaitlist'),
            prompt: translate('workspace.accounting.integrationWaitlist.waitlistDescription'),
            confirmText: translate('common.buttonConfirm'),
            shouldShowCancelButton: false,
        });
    }, [errors, pendingAction, showConfirmModal, signupTimestamp, translate]);

    const isOnWaitlist = !!signupTimestamp && !pendingAction;

    const joinWaitlist = () => {
        if (isJoiningWaitlist.current || pendingAction) {
            return;
        }
        if (!canWrite) {
            showReadOnlyModal();
            return;
        }
        // Prevent repeated presses before the pending account state reaches this component.
        isJoiningWaitlist.current = true;
        joinIntegrationWaitlist(integration);
    };

    return (
        <Button
            onPress={joinWaitlist}
            isDisabled={isOnWaitlist || !!pendingAction}
            // A queued signup can't finish offline, so the button stays disabled instead of spinning until the connection returns
            isLoading={!isOffline && !!pendingAction}
            style={styles.justifyContentCenter}
            innerStyles={!canWrite && !isOnWaitlist ? [styles.buttonOpacityDisabled, styles.buttonDisabled] : undefined}
            hoverStyles={!canWrite && !isOnWaitlist ? [styles.buttonOpacityDisabled, styles.buttonDisabled] : undefined}
            size={CONST.BUTTON_SIZE.SMALL}
            sentryLabel={SENTRY_LABELS[integration]}
        >
            {isOnWaitlist && <Button.Icon src={icons.Checkmark} />}
            <Button.Text>{translate(isOnWaitlist ? 'workspace.accounting.integrationWaitlist.onWaitlistButton' : 'workspace.accounting.integrationWaitlist.joinWaitlist')}</Button.Text>
        </Button>
    );
}

export default IntegrationWaitlistButton;
