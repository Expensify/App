import type {WaitlistIntegration} from '@libs/IntegrationWaitlistUtils';

import type CONST from '@src/CONST';
import type IconAsset from '@src/types/utils/IconAsset';

import type {ComponentRef} from 'react';
import type {View} from 'react-native';
import type {ValueOf} from 'type-fest';

type ConnectionsTab = ValueOf<typeof CONST.TAB.CONNECTIONS>;

/** The tabs a listing can belong to. All shows every listing. */
type ConnectionCategory = Exclude<ConnectionsTab, typeof CONST.TAB.CONNECTIONS.ALL>;

type ConnectionStatus = {
    /** A broken connection shows a Fix button instead of Configure */
    isBroken: boolean;

    message: string;

    /** Shows a spinner instead of the Configure button while the connection syncs */
    isSyncing?: boolean;
};

/** One integration on the Connections page, either available to connect or already connected. */
type ConnectionListing = {
    /** Unique across all categories */
    key: string;

    category: ConnectionCategory;

    title: string;

    /** Local asset, or a remote logo URL for Merge providers */
    icon?: IconAsset | string;

    /** Only set while the integration is connected to the workspace */
    status?: ConnectionStatus;

    onConnect?: () => void;

    /** Shows an "Offer" badge for a partner promotion. The badge only opens the offer when `onPress` is set. */
    offer?: {onPress?: () => void};

    /** Shows a spinner instead of "+" while the data the connection flow needs is still loading */
    isLoading?: boolean;

    /** Opens the connection's settings. Only called for connected listings. */
    onConfigure?: () => void;

    /** Receives the element that starts the connection, since some accounting setup flows anchor a popover to it */
    registerConnectButton?: (button: ComponentRef<typeof View> | null) => void;

    /** Why the last connect flow failed. The backend clears it once the integration connects. */
    connectError?: string | null;

    /** Set when the user can't connect this provider yet, so the card offers its waitlist instead */
    waitlistIntegration?: WaitlistIntegration;
};

export type {ConnectionsTab, ConnectionStatus, ConnectionListing};
