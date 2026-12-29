import TextLink from '@components/TextLink';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';

import type {ReactNode} from 'react';

import React from 'react';

import type {MergeProviderCardDescriptor} from './types';

type UseMergeProviderCardDetailsParams = {
    card: MergeProviderCardDescriptor;
    handleConnect: () => void;
    canWriteMoreFeatures: boolean;
    showReadOnlyModal: () => void;
};

/** The status text and sync error of a Merge provider on the Connections HR and Recruiting panels */
function useMergeProviderCardDetails({card, handleConnect, canWriteMoreFeatures, showReadOnlyModal}: UseMergeProviderCardDetailsParams) {
    const {translate, datetimeToRelative} = useLocalize();
    const styles = useThemeStyles();
    const {isOffline} = useNetwork();
    const icons = useMemoizedLazyExpensifyIcons(['Building']);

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

    // While the setup is incomplete only the rows that failed to save are shown, so the admin is steered to the setup flow first.
    const visibleConfigRows = card.isConnected && !card.isInitialSyncInProgress ? (card.configRows ?? []).filter((row) => !card.completeSetupRoute || !!row.errors) : [];

    return {fallbackIcon, cardIcon, connectionDescription, lastSyncErrorMessage, visibleConfigRows};
}

export default useMergeProviderCardDetails;
