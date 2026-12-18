/**
 * A single integration tile on the Connections page. Connected integrations show their status and a Configure or Fix
 * button, and the rest show a "+" that starts the connection flow. One whose last connect flow failed shows as broken with the reason.
 */
import ActivityIndicator from '@components/ActivityIndicator';
import UserAvatar from '@components/Avatar/UserAvatar';
import Badge from '@components/Badge';
import Button from '@components/Button';
import Icon from '@components/Icon';
import MenuItem from '@components/MenuItem';
import {useSession} from '@components/OnyxListItemProvider';
import TextWithTooltip from '@components/TextWithTooltip';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

import type {ConnectionListing} from './types';

type ConnectionCardProps = {
    listing: ConnectionListing;

    /** Stacks the card at full width instead of wrapping it by its minimum width */
    shouldUseFullWidth: boolean;
};

function ConnectionCard({listing, shouldUseFullWidth}: ConnectionCardProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const theme = useTheme();
    const session = useSession();
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const icons = useMemoizedLazyExpensifyIcons(['Building', 'Plus']);
    const {title, icon, status, offer, onConnect, onConfigure, registerConnectButton, isLoading, connectError} = listing;
    // A failed connect flow leaves the integration disconnected, so it keeps its "+" to retry but shows why it failed like a broken connection
    const isBroken = status ? status.isBroken : !!connectError;
    const statusMessage = status ? status.message : connectError;
    const pressCard = status ? onConfigure : onConnect;

    const connectIcon = (
        <View style={[styles.justifyContentCenter, styles.mr2]}>
            {isLoading ? (
                <ActivityIndicator />
            ) : (
                <Icon
                    src={icons.Plus}
                    width={variables.iconSizeSmall}
                    height={variables.iconSizeSmall}
                    fill={theme.icon}
                />
            )}
        </View>
    );

    let statusComponent = (
        <Button
            size={CONST.BUTTON_SIZE.SMALL}
            variant={status?.isBroken ? CONST.BUTTON_VARIANT.DANGER : undefined}
            onPress={onConfigure}
            style={styles.alignSelfCenter}
            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.CONFIGURE_BUTTON}
        >
            <Button.Text>{translate(status?.isBroken ? 'workspace.connections.fix' : 'workspace.connections.configure')}</Button.Text>
        </Button>
    );
    if (status?.isSyncing) {
        statusComponent = (
            <View style={styles.justifyContentCenter}>
                <ActivityIndicator />
            </View>
        );
    }

    return (
        <View
            style={[
                styles.workspaceSectionMoreFeaturesItem,
                styles.p0,
                styles.overflowHidden,
                // Uses width, not flexBasis, since native Yoga caches a flexBasis percentage across rotations.
                shouldUseFullWidth ? [styles.flexBasisAuto, styles.w100, StyleUtils.getMinimumWidth(0)] : styles.connectionCard,
            ]}
        >
            <MenuItem.Root
                ref={registerConnectButton}
                accessibilityLabel={[title, statusMessage].filter(Boolean).join(', ')}
                style={[styles.pv4, styles.ph4]}
                onPress={pressCard ? callIfAuthenticated(pressCard, session) : undefined}
                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.CARD}
                isDisabled={!status && (isOffline || !!isLoading)}
            >
                <MenuItem.Row>
                    {!!icon && (
                        <MenuItem.Leading>
                            <UserAvatar
                                source={icon}
                                accountID={CONST.DEFAULT_NUMBER_ID}
                                size={CONST.AVATAR_SIZE.DEFAULT}
                                // Many partner logos are transparent, so they need a white backdrop in both themes
                                imageStyles={styles.backgroundWhite}
                                fallbackIcon={icons.Building}
                            />
                        </MenuItem.Leading>
                    )}
                    <MenuItem.Content>
                        <View style={[styles.flexRow, styles.alignItemsCenter]}>
                            <MenuItem.Title style={[styles.textStrong, styles.flexShrink1]}>{title}</MenuItem.Title>
                            {!!offer && (
                                <Badge
                                    text={translate('workspace.connections.offer')}
                                    isCondensed
                                    badgeStyles={[styles.ml2, styles.badgeOffer]}
                                    textStyles={styles.badgeOfferText}
                                    onPress={offer.onPress}
                                    pressable={!!offer.onPress}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.OFFER_BADGE}
                                />
                            )}
                        </View>
                        {(!!status || isBroken) && (
                            <View style={[styles.flexRow, styles.alignItemsCenter]}>
                                <Badge
                                    text={translate(isBroken ? 'workspace.connections.broken' : 'workspace.connections.active')}
                                    success={!isBroken}
                                    error={isBroken}
                                    isCondensed
                                    badgeStyles={styles.ml0}
                                />
                                {!!statusMessage && (
                                    <TextWithTooltip
                                        shouldShowTooltip
                                        text={statusMessage}
                                        numberOfLines={1}
                                        style={[styles.textLabelSupporting, styles.textLineHeightNormal, styles.flex1, styles.ml2]}
                                    />
                                )}
                            </View>
                        )}
                    </MenuItem.Content>
                    <MenuItem.Trailing>{status ? statusComponent : connectIcon}</MenuItem.Trailing>
                </MenuItem.Row>
            </MenuItem.Root>
        </View>
    );
}

export default ConnectionCard;
