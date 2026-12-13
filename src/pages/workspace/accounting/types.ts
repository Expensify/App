import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';

import type CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type {ErrorFields, PendingAction, PendingFields} from '@src/types/onyx/OnyxCommon';
import type IconAsset from '@src/types/utils/IconAsset';
import type {SentryLabel, WithSentryLabelWhenPressable} from '@src/types/utils/SentryLabel';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

type AccountingRowFeedback = {
    pendingAction?: PendingAction;
    brickRoadIndicator?: ValueOf<typeof CONST.BRICK_ROAD_INDICATOR_STATUS>;
};

type AccountingEntityRow = AccountingRowFeedback &
    WithSentryLabelWhenPressable & {
        description: string;
        title: string;
        onPress?: () => void;
    };

type AccountingConfigurationRow = AccountingRowFeedback & {
    title: string;
    icon: IconAsset;
    sentryLabel: SentryLabel;
    onPress?: () => void;
};

type ConnectionsAccountingPageProps = WithPolicyConnectionsProps & {
    policy: OnyxEntry<Policy>;
};

type WorkspaceUpgradeNavigationDetails = {
    /** Integration alias for workspace upgrade navigation. If passed, and the user doesn't have control policy, they will be redirected to the upgrade page */
    integrationAlias: string;
    /** Route to redirect to after upgrading the workspace */
    backToAfterWorkspaceUpgradeRoute: string;
};

type AccountingIntegration = {
    title: string;
    icon?: IconAsset;
    setupConnectionFlow: React.ReactNode;
    onImportPagePress: () => void;
    subscribedImportSettings?: string[];
    onExportPagePress: () => void;
    subscribedExportSettings?: string[];
    externalSubscribedExportSettingsPendingAction?: PendingAction;
    externalSubscribedExportSettingsHasErrorFields?: boolean;
    onAdvancedPagePress: () => void;
    subscribedAdvancedSettings?: string[];
    onCardReconciliationPagePress?: () => void;
    pendingFields?: PendingFields<string>;
    errorFields?: ErrorFields;
    workspaceUpgradeNavigationDetails?: WorkspaceUpgradeNavigationDetails;
    /** The workspace can't connect yet, and the setup flow first asks the admin to fix that, so starting it must not replace the current integration */
    hasUnmetConnectPrerequisite?: boolean;
};

export type {AccountingEntityRow, AccountingConfigurationRow, ConnectionsAccountingPageProps, AccountingIntegration};
