import {ModalActions} from '@components/Modal/Global/ModalContext';
import TextLink from '@components/TextLink';
import type ThreeDotsMenuProps from '@components/ThreeDotsMenu/types';

import useConfirmModal from '@hooks/useConfirmModal';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useThemeStyles from '@hooks/useThemeStyles';

import {removePolicyConnection, syncConnection} from '@libs/actions/connections';
import {isMergeConnectionName, showMergeManualSyncLimitModalIfReached} from '@libs/merge/MergeUtils';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import type Policy from '@src/types/onyx/Policy';

import type {ReactNode} from 'react';

import React from 'react';

import type {MergeProviderCardDescriptor} from './types';

type UseMergeProviderCardDetailsParams = {
    card: MergeProviderCardDescriptor;
    policy: Policy | undefined;
    handleConnect: () => void;
    canWriteMoreFeatures: boolean;
    showReadOnlyModal: () => void;

    /** Runs once the user confirms disconnecting and takes over calling `disconnect`, so the panel can close before the connection is removed */
    onDisconnect?: (disconnect: () => void) => void;
};

/** The status text, sync error and overflow menu of a Merge provider on the Connections HR and Recruiting panels */
function useMergeProviderCardDetails({card, policy, handleConnect, canWriteMoreFeatures, showReadOnlyModal, onDisconnect}: UseMergeProviderCardDetailsParams) {
    const {translate, datetimeToRelative} = useLocalize();
    const styles = useThemeStyles();
    const {isOffline} = useNetwork();
    const icons = useMemoizedLazyExpensifyIcons(['Sync', 'Trashcan', 'Building', 'CheckCircle', 'Key']);
    const {showConfirmModal} = useConfirmModal();

    const fallbackIcon = icons.Building;
    const cardIcon = card.icon || fallbackIcon;

    let connectionDescription: string;
    if (card.isSyncInProgress) {
        connectionDescription = card.syncStageInProgress ? translate('workspace.hr.syncStageName', card.syncStageInProgress) : translate(`workspace.${card.category}.syncing`);
    } else if (!card.successfulDate) {
        connectionDescription = translate('workspace.merge.notSync');
    } else {
        connectionDescription = translate('workspace.merge.lastSync', datetimeToRelative(card.successfulDate));
    }

    // Checked in this order: reconnect, then a stale selection, then any other sync failure. A stale
    // selection is reported here even if the same sync also failed for an unrelated reason.
    let lastSyncErrorMessage: ReactNode | undefined;
    if (card.needsReconnect) {
        lastSyncErrorMessage = (
            <>
                {`${translate('workspace.merge.authenticationError', card.displayName)} `}
                {!isOffline && (
                    <TextLink
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.MERGE_RECONNECT_LINK}
                        style={[styles.link, styles.fontSizeLabel]}
                        onPress={handleConnect}
                    >
                        {translate('workspace.merge.reconnectLink')}
                    </TextLink>
                )}
            </>
        );
    } else if (card.staleGroupsRoute) {
        const staleGroupsRoute = card.staleGroupsRoute;
        lastSyncErrorMessage = (
            <>
                {`${translate('workspace.hr.mergeHR.groups.staleSelectionError', card.displayName)} `}
                <TextLink
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.MERGE_UPDATE_GROUP_SELECTION_LINK}
                    style={[styles.link, styles.fontSizeLabel]}
                    onPress={() => {
                        if (!canWriteMoreFeatures) {
                            showReadOnlyModal();
                            return;
                        }
                        Navigation.navigate(staleGroupsRoute);
                    }}
                >
                    {translate('workspace.hr.mergeHR.groups.updateSelectionLink')}
                </TextLink>
            </>
        );
    } else if (card.hasError) {
        const genericError = translate('workspace.merge.syncError', card.displayName);
        lastSyncErrorMessage = card.lastSyncErrorMessage ? `${genericError} ("${card.lastSyncErrorMessage}")` : genericError;
    }

    const getPrimaryMenuItem = (): ThreeDotsMenuProps['menuItems'][number] => {
        if (card.needsReconnect) {
            return {
                icon: icons.Sync,
                text: translate('workspace.merge.reconnect'),
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.MERGE_MENU_RECONNECT,
                onSelected: handleConnect,
                disabled: isOffline,
            };
        }
        if (card.completeSetupRoute) {
            return {
                icon: icons.CheckCircle,
                text: translate('workspace.merge.completeSetup'),
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.MERGE_MENU_COMPLETE_SETUP,
                onSelected: () => {
                    if (!canWriteMoreFeatures) {
                        showReadOnlyModal();
                        return;
                    }
                    if (card.completeSetupRoute) {
                        Navigation.navigate(card.completeSetupRoute);
                    }
                },
                disabled: isOffline,
            };
        }
        return {
            icon: icons.Sync,
            text: translate('workspace.merge.syncNow'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.MERGE_MENU_SYNC_NOW,
            onSelected: () => {
                if (showMergeManualSyncLimitModalIfReached(policy, card.connectionName, translate, showConfirmModal)) {
                    return;
                }
                syncConnection(policy, card.connectionName);
            },
            disabled: isOffline,
            shouldCallAfterModalHide: true,
        };
    };

    const manageConnectionMenuItems: ThreeDotsMenuProps['menuItems'] =
        isMergeConnectionName(card.connectionName) && !card.needsReconnect
            ? [
                  {
                      icon: icons.Key,
                      text: translate('workspace.merge.manageConnection'),
                      sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.MERGE_MENU_MANAGE_CONNECTION,
                      onSelected: async () => {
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
                          if (result?.action !== ModalActions.CONFIRM) {
                              return;
                          }
                          handleConnect();
                      },
                      disabled: isOffline,
                      shouldCallAfterModalHide: true,
                  },
              ]
            : [];

    const overflowMenu: ThreeDotsMenuProps['menuItems'] = [
        getPrimaryMenuItem(),
        ...manageConnectionMenuItems,
        {
            icon: icons.Trashcan,
            text: translate('workspace.merge.disconnect'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.MERGE_MENU_DISCONNECT,
            onSelected: () => {
                showConfirmModal({
                    title: translate('workspace.merge.disconnectTitle', card.displayName),
                    prompt: translate('workspace.merge.disconnectPrompt', card.displayName),
                    confirmText: translate('workspace.merge.disconnect'),
                    cancelText: translate('common.cancel'),
                    buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                }).then((result) => {
                    if (result?.action !== ModalActions.CONFIRM || !policy) {
                        return;
                    }
                    const disconnect = () => removePolicyConnection(policy, card.connectionName);
                    if (onDisconnect) {
                        onDisconnect(disconnect);
                        return;
                    }
                    disconnect();
                });
            },
            shouldCallAfterModalHide: true,
        },
    ];

    // While the setup is incomplete only the rows that failed to save are shown, so the admin is steered to the setup flow first.
    const visibleConfigRows = card.isConnected && !card.isInitialSyncInProgress ? (card.configRows ?? []).filter((row) => !card.completeSetupRoute || !!row.errors) : [];

    return {fallbackIcon, cardIcon, connectionDescription, lastSyncErrorMessage, overflowMenu, visibleConfigRows};
}

export default useMergeProviderCardDetails;
