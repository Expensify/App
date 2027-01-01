import ActivityIndicator from '@components/ActivityIndicator';
import UserAvatar from '@components/Avatar/UserAvatar';
import FormHelpMessage from '@components/FormHelpMessage';
import Header from '@components/Header';
import MenuItem from '@components/MenuItem';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import {useSession} from '@components/OnyxListItemProvider';
import RenderHTML from '@components/RenderHTML';
import ScrollView from '@components/ScrollView';

import useEnvironment from '@hooks/useEnvironment';
import useLocalize from '@hooks/useLocalize';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearMergeConnectionErrorField} from '@libs/actions/connections/merge';
import Navigation from '@libs/Navigation/Navigation';

import MergeProviderMenu from '@pages/workspace/merge/MergeProviderMenu';
import type {MergeProviderCardDescriptor} from '@pages/workspace/merge/types';
import useMergeProviderCardDetails from '@pages/workspace/merge/useMergeProviderCardDetails';

import {callIfAuthenticated, getLinkRouteIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import type Policy from '@src/types/onyx/Policy';

import React from 'react';
import {View} from 'react-native';

type ConnectionsMergeProviderCardProps = {
    /** Descriptor object containing the Merge provider's display info, connection state, and sync status. */
    card: MergeProviderCardDescriptor;

    /** The workspace policy that owns this Merge integration. */
    policy: Policy | undefined;

    /** Callback invoked when the user taps the "Connect" or "Reconnect" button. */
    handleConnect: () => void;

    /** Called once the user confirms disconnecting and takes over calling `disconnect` */
    onDisconnect?: (disconnect: () => void) => void;

    /** Called when the header's back button is pressed. */
    onBackButtonPress: () => void;

    /** Whether the current user can edit this Merge connection. */
    canWriteMoreFeatures: boolean;

    /** Shows the read-only action modal. */
    showReadOnlyModal: () => void;
};

function ConnectionsMergeProviderCard({card, policy, handleConnect, onDisconnect, onBackButtonPress, canWriteMoreFeatures, showReadOnlyModal}: ConnectionsMergeProviderCardProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const session = useSession();
    const StyleUtils = useStyleUtils();
    const {environmentURL} = useEnvironment();
    const {cardIcon, connectionDescription, lastSyncErrorMessage, visibleConfigRows} = useMergeProviderCardDetails({
        card,
        handleConnect,
        canWriteMoreFeatures,
        showReadOnlyModal,
    });

    return (
        <>
            <Header>
                <Header.BackButton onPress={onBackButtonPress} />
                <UserAvatar
                    containerStyles={[StyleUtils.getWidthAndHeightStyle(StyleUtils.getAvatarSize(CONST.AVATAR_SIZE.DEFAULT)), styles.mr3]}
                    // Many partner logos are transparent, so they need a white backdrop in both themes
                    imageStyles={styles.backgroundWhite}
                    size={CONST.AVATAR_SIZE.DEFAULT}
                    source={cardIcon}
                    accountID={CONST.DEFAULT_NUMBER_ID}
                />
                <Header.Title
                    title={card.displayName}
                    subtitle={!card.completeSetupRoute && card.isConnected ? connectionDescription : undefined}
                    titleStyles={[styles.textNormal, styles.lineHeightLarge]}
                />
                {card.isSyncInProgress && <ActivityIndicator style={styles.popoverMenuIcon} />}
                {card.isConnected && canWriteMoreFeatures && !card.isSyncInProgress && (
                    <MergeProviderMenu
                        card={card}
                        policy={policy}
                        handleConnect={handleConnect}
                        canWriteMoreFeatures={canWriteMoreFeatures}
                        showReadOnlyModal={showReadOnlyModal}
                        onDisconnect={onDisconnect}
                    />
                )}
            </Header>
            <ScrollView
                contentContainerStyle={styles.pt3}
                addBottomSafeAreaPadding
            >
                {!!card.completeSetupRoute && (
                    <View style={[styles.ph5, styles.mb3]}>
                        <RenderHTML html={translate(`workspace.${card.category}.setupIncomplete`, canWriteMoreFeatures ? `${environmentURL}/${card.completeSetupRoute}` : undefined)} />
                    </View>
                )}
                {!!lastSyncErrorMessage && (
                    <FormHelpMessage
                        isError
                        message={lastSyncErrorMessage}
                        style={[styles.ph5, styles.mb3]}
                    />
                )}
                {visibleConfigRows.map((row) => (
                    <OfflineWithFeedback
                        key={row.field}
                        pendingAction={row.pendingAction}
                        errors={row.errors}
                        onClose={() => clearMergeConnectionErrorField(policy?.id, card.connectionName, row.field)}
                    >
                        <MenuItem.Root
                            sentryLabel={row.sentryLabel}
                            onPress={canWriteMoreFeatures ? callIfAuthenticated(() => Navigation.navigate(row.route), session) : undefined}
                            linkRoute={getLinkRouteIfAuthenticated(row.route, session)}
                        >
                            <MenuItem.Row>
                                {!!row.icon && (
                                    <MenuItem.Leading>
                                        <MenuItem.Icon src={row.icon} />
                                    </MenuItem.Leading>
                                )}
                                <MenuItem.Content>
                                    {row.shouldRenderAsMenuItem ? (
                                        <>
                                            <MenuItem.Title numberOfLines={row.numberOfLinesTitle ?? 1}>{row.title ?? ''}</MenuItem.Title>
                                            {!!row.description && <MenuItem.Description>{row.description}</MenuItem.Description>}
                                        </>
                                    ) : (
                                        <>
                                            {!!row.title && (
                                                <>
                                                    {!!row.description && <MenuItem.FieldName>{row.description}</MenuItem.FieldName>}
                                                    <MenuItem.FieldValue numberOfLines={row.numberOfLinesTitle ?? 1}>{row.title}</MenuItem.FieldValue>
                                                </>
                                            )}
                                            {!row.title && !!row.description && <MenuItem.FieldNamePlaceholder>{row.description}</MenuItem.FieldNamePlaceholder>}
                                        </>
                                    )}
                                </MenuItem.Content>
                                <MenuItem.Trailing>
                                    {(!!row.errors || row.hasInvalidValue) && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                                    {canWriteMoreFeatures && <MenuItem.Chevron />}
                                </MenuItem.Trailing>
                            </MenuItem.Row>
                        </MenuItem.Root>
                    </OfflineWithFeedback>
                ))}
            </ScrollView>
        </>
    );
}

export default ConnectionsMergeProviderCard;
