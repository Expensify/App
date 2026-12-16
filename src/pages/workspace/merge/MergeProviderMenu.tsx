/** Composes the connection actions while keeping confirmation modals after the menu's dismissal. */
import Icon from '@components/Icon';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import * as PopoverMenu from '@components/PopoverMenu/v2';
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import Tooltip from '@components/Tooltip/PopoverAnchorTooltip';

import useConfirmModal from '@hooks/useConfirmModal';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {removePolicyConnection, syncConnection} from '@libs/actions/connections';
import Log from '@libs/Log';
import {isMergeConnectionName, showMergeManualSyncLimitModalIfReached} from '@libs/merge/MergeUtils';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import type Policy from '@src/types/onyx/Policy';
import type AnchorAlignment from '@src/types/utils/AnchorAlignment';

import React, {useRef} from 'react';

import type {MergeProviderCardDescriptor} from './types';

const ANCHOR_ALIGNMENT: AnchorAlignment = {
    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT,
    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
};

type MergeProviderMenuProps = {
    card: MergeProviderCardDescriptor;
    policy: Policy | undefined;
    handleConnect: () => void;
    canWriteMoreFeatures: boolean;
    showReadOnlyModal: () => void;
    /** Takes over disconnecting so the panel can close before the connection is removed. */
    onDisconnect?: (disconnect: () => void) => void;
};

function MergeProviderMenuTrigger() {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const theme = useTheme();
    const icons = useMemoizedLazyExpensifyIcons(['ThreeDots']);
    const isVisible = PopoverMenu.useIsPopoverVisible();

    return (
        <PopoverMenu.Trigger sentryLabel={CONST.SENTRY_LABEL.HEADER.MORE_BUTTON}>
            <Tooltip text={translate('common.more')}>
                <PressableWithFeedback
                    style={styles.touchableButtonImage}
                    role={CONST.ROLE.BUTTON}
                    accessibilityLabel={translate('common.more')}
                    sentryLabel={CONST.SENTRY_LABEL.HEADER.MORE_BUTTON}
                >
                    <Icon
                        src={icons.ThreeDots}
                        fill={isVisible ? theme.success : theme.icon}
                    />
                </PressableWithFeedback>
            </Tooltip>
        </PopoverMenu.Trigger>
    );
}

function MergeProviderMenu({card, policy, handleConnect, canWriteMoreFeatures, showReadOnlyModal, onDisconnect}: MergeProviderMenuProps) {
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const icons = useMemoizedLazyExpensifyIcons(['Sync', 'Trashcan', 'CheckCircle', 'Key']);
    const {showConfirmModal} = useConfirmModal();
    const pendingAction = useRef<(() => void | Promise<void>) | undefined>(undefined);

    const runPendingAction = async () => {
        const action = pendingAction.current;
        pendingAction.current = undefined;
        await action?.();
    };

    const completeSetup = () => {
        if (!canWriteMoreFeatures) {
            showReadOnlyModal();
            return;
        }
        if (card.completeSetupRoute) {
            Navigation.navigate(card.completeSetupRoute);
        }
    };

    const sync = () => {
        if (showMergeManualSyncLimitModalIfReached(policy, card.connectionName, translate, showConfirmModal)) {
            return;
        }
        syncConnection(policy, card.connectionName);
    };

    const manageConnection = async () => {
        if (!canWriteMoreFeatures) {
            showReadOnlyModal();
            return;
        }
        const result = await showConfirmModal({
            title: translate('workspace.merge.manageConnectionTitle', card.displayName),
            prompt: translate('workspace.merge.manageConnectionPrompt', card.displayName),
            confirmText: translate('common.continue'),
            cancelText: translate('common.cancel'),
            shouldDisableConfirmButtonWhenOffline: true,
        });
        if (result?.action === ModalActions.CONFIRM) {
            handleConnect();
        }
    };

    const confirmDisconnect = async () => {
        const result = await showConfirmModal({
            title: translate('workspace.merge.disconnectTitle', card.displayName),
            prompt: translate('workspace.merge.disconnectPrompt', card.displayName),
            confirmText: translate('workspace.merge.disconnect'),
            cancelText: translate('common.cancel'),
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        });
        if (result?.action !== ModalActions.CONFIRM || !policy) {
            return;
        }
        const disconnect = () => removePolicyConnection(policy, card.connectionName);
        if (onDisconnect) {
            onDisconnect(disconnect);
            return;
        }
        disconnect();
    };

    return (
        <PopoverMenu.Root>
            <MergeProviderMenuTrigger />
            {/* Wait for dismissal before opening another modal, matching the previous menu's deferred actions. */}
            <PopoverMenu.Content
                anchorAlignment={ANCHOR_ALIGNMENT}
                onModalHide={() => {
                    runPendingAction().catch((error: unknown) => {
                        Log.alert('[MergeProviderMenu] Failed to run pending action', {error: String(error)});
                    });
                }}
            >
                {card.needsReconnect && (
                    <PopoverMenu.Item
                        icon={icons.Sync}
                        text={translate('workspace.merge.reconnect')}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.MERGE_MENU_RECONNECT}
                        onSelect={handleConnect}
                        disabled={isOffline}
                    />
                )}
                {!card.needsReconnect && !!card.completeSetupRoute && (
                    <PopoverMenu.Item
                        icon={icons.CheckCircle}
                        text={translate('workspace.merge.completeSetup')}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.MERGE_MENU_COMPLETE_SETUP}
                        onSelect={completeSetup}
                        disabled={isOffline}
                    />
                )}
                {!card.needsReconnect && !card.completeSetupRoute && (
                    <PopoverMenu.Item
                        icon={icons.Sync}
                        text={translate('workspace.merge.syncNow')}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.MERGE_MENU_SYNC_NOW}
                        onSelect={() => {
                            pendingAction.current = sync;
                        }}
                        disabled={isOffline}
                    />
                )}
                {isMergeConnectionName(card.connectionName) && !card.needsReconnect && (
                    <PopoverMenu.Item
                        icon={icons.Key}
                        text={translate('workspace.merge.manageConnection')}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.MERGE_MENU_MANAGE_CONNECTION}
                        onSelect={() => {
                            pendingAction.current = manageConnection;
                        }}
                        disabled={isOffline}
                    />
                )}
                <PopoverMenu.Item
                    icon={icons.Trashcan}
                    text={translate('workspace.merge.disconnect')}
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.MERGE_MENU_DISCONNECT}
                    onSelect={() => {
                        pendingAction.current = confirmDisconnect;
                    }}
                />
            </PopoverMenu.Content>
        </PopoverMenu.Root>
    );
}

export default MergeProviderMenu;
