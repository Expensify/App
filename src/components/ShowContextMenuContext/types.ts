import type {ContextMenuAnchor} from '@pages/inbox/report/ContextMenu/ReportActionContextMenu';

import type {Report, ReportAction} from '@src/types/onyx';

import type {RefObject} from 'react';
import type {GestureResponderEvent} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

type ShowContextMenuStateContextType = {
    anchor: RefObject<ContextMenuAnchor> | null;
    report: OnyxEntry<Report>;
    action: OnyxEntry<ReportAction>;
    transactionThreadReport?: OnyxEntry<Report>;
    isDisabled: boolean;
    shouldDisplayContextMenu?: boolean;
    originalReportID?: string;

    /** Whether the report action is shown in the side panel, so the long press menu opens threads there */
    isInSidePanel?: boolean;
};

type ShowContextMenuActionsContextType = {
    checkIfContextMenuActive: () => void;
    onShowContextMenu: (callback: () => void) => void;
    showMessageContextMenu?: (event: GestureResponderEvent) => void;
};

export type {ShowContextMenuStateContextType, ShowContextMenuActionsContextType};
