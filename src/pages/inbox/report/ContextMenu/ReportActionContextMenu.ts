import {getIsShareSheetOpen} from '@libs/fileDownload/shareSheetState';
import type {ComposerType} from '@libs/ReportActionComposeFocusManager';

import type CONST from '@src/CONST';
import type {Report, ReportAction} from '@src/types/onyx';

import type {ComponentRef, RefObject} from 'react';
// eslint-disable-next-line no-restricted-imports
import type {GestureResponderEvent, Text as RNText, TextInput, View} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import React from 'react';

import type {ContextMenuAction} from './ContextMenuActions';

type OnConfirm = () => void;

type OnCancel = () => void;

type ContextMenuType = ValueOf<typeof CONST.CONTEXT_MENU_TYPES>;

type ContextMenuAnchor = ComponentRef<typeof View> | ComponentRef<typeof RNText> | ComponentRef<typeof TextInput> | Element | null | undefined;

type ShowContextMenuParams = {
    type: ContextMenuType;

    /** The press that opened the menu. A key press on the overflow menu button gives a keyboard event, which has no pointer position. */
    event: GestureResponderEvent | MouseEvent | KeyboardEvent;
    selection: string;
    contextMenuAnchor: ContextMenuAnchor;
    report?: {
        reportID?: string;
        originalReportID?: string;
    };
    reportAction?: {
        reportActionID?: string;
        isThreadReportParentAction?: boolean;
    };
    callbacks?: {
        onShow?: () => void;
        onHide?: () => void;
        setIsEmojiPickerActive?: (state: boolean) => void;
    };
    disabledOptions?: ContextMenuAction[];
    shouldCloseOnTarget?: boolean;
    isOverflowMenu?: boolean;
    withoutOverlay?: boolean;

    /** Whether the report action is shown in the side panel. The popover is mounted outside it, so it cannot read the side panel context. */
    isInSidePanel?: boolean;
};

type ShowContextMenu = (params: ShowContextMenuParams) => void;

type HideContextMenuParams = {
    callbacks?: {
        onHide?: () => void;
    };
    /** Delay before hiding (ms). Run on the UI thread via Reanimated.
     *  https://github.com/Expensify/App/issues/89069 */
    hideDelayMs?: number;
};
type HideContextMenu = (params?: HideContextMenuParams) => void;

type ReportActionContextMenu = {
    showContextMenu: ShowContextMenu;
    hideContextMenu: HideContextMenu;
    showDeleteModal: (reportID: string, reportAction: OnyxEntry<ReportAction>, shouldSetModalVisibility?: boolean, onConfirm?: OnConfirm, onCancel?: OnCancel) => void;
    hideDeleteModal: () => void;
    handleHoldEducationalModal: (performHold: () => void, moneyRequestChatReport: OnyxEntry<Report>) => Promise<() => void>;
    isActiveReportAction: (accountID: string | number) => boolean;
    instanceIDRef: RefObject<string>;
    runAndResetOnPopoverHide: () => void;
    clearActiveReportAction: () => void;
    contentRef: RefObject<ComponentRef<typeof View> | null>;
    isContextMenuOpening: boolean;
    composerToRefocusOnCloseEmojiPicker?: ComposerType;
};

const contextMenuRef = React.createRef<ReportActionContextMenu>();

// Retry budget for waiting on the lazy-mounted popover ref.
// 10 attempts × ~16ms ≈ 160ms total, enough to cover React.lazy chunk load + commit
// on a cold start without blocking user interaction for long.
const MAX_CONTEXT_MENU_MOUNT_RETRIES = 10;
const CONTEXT_MENU_MOUNT_RETRY_INTERVAL_MS = 16;

// Bridge used when PopoverReportActionContextMenu is lazy-mounted: lets showContextMenu
// trigger eager mount if the user interacts before the idle-deferred mount runs.
let ensureContextMenuMounted: (() => void) | null = null;

function registerEnsureContextMenuMounted(handler: (() => void) | null) {
    ensureContextMenuMounted = handler;
}

// How long the success icon (Checkmark / "Copied!") stays visible before the menu hides.
const SUCCESS_STATE_HIDE_DELAY_MS = 800;

/**
 * Hide the ReportActionContextMenu modal popover.
 * @param [shouldDelay] - whether the menu should close after a delay
 * @param [onHideCallback] - Callback to be called after Context Menu is completely hidden
 */
function hideContextMenu(shouldDelay?: boolean, onHideCallback = () => {}, params?: HideContextMenuParams) {
    if (!contextMenuRef.current) {
        return;
    }

    contextMenuRef.current.hideContextMenu({
        ...params,
        callbacks: {
            ...params?.callbacks,
            onHide: onHideCallback,
        },
        ...(shouldDelay ? {hideDelayMs: SUCCESS_STATE_HIDE_DELAY_MS} : {}),
    });
}

/**
 * Show the ReportActionContextMenu modal popover.
 *
 * @param type - the context menu type to display [EMAIL, LINK, REPORT_ACTION, REPORT]
 * @param [event] - A press event.
 * @param [selection] - Copied content.
 * @param contextMenuAnchor - popoverAnchor
 * @param reportID - Active Report Id
 * @param reportActionID - ReportActionID for ContextMenu
 * @param originalReportID - The current Report Id of the reportAction
 * @param [onShow=() => {}] - Run a callback when Menu is shown
 * @param [onHide=() => {}] - Run a callback when Menu is hidden
 */
function showContextMenu(showContextMenuParams: ShowContextMenuParams) {
    // UIKit can't present the menu while the share sheet is up (it would count as open without ever being shown and the press that
    // started under the sheet would never end), so don't show it until the sheet is closed. Callers mark their row as active before
    // calling this and only clear it in onHide, so report the menu as hidden right away or the row would stay dimmed.
    if (getIsShareSheetOpen()) {
        showContextMenuParams.callbacks?.onHide?.();
        return;
    }
    if (!contextMenuRef.current) {
        // Popover is lazy-mounted; trigger eager mount and retry until the ref is populated
        // so a fast cold-start interaction isn't silently dropped.
        ensureContextMenuMounted?.();
        let retries = MAX_CONTEXT_MENU_MOUNT_RETRIES;
        const attempt = () => {
            if (contextMenuRef.current) {
                showContextMenu(showContextMenuParams);
                return;
            }
            if (retries-- > 0) {
                setTimeout(attempt, CONTEXT_MENU_MOUNT_RETRY_INTERVAL_MS);
            }
        };
        attempt();
        return;
    }
    const show = () => {
        contextMenuRef.current?.showContextMenu(showContextMenuParams);
    };

    // If there is an already open context menu, close it first before opening
    // a new one.
    if (contextMenuRef.current.instanceIDRef.current) {
        hideContextMenu(false, show);
        return;
    }

    show();
}

/**
 * Hides the Confirm delete action modal
 */
function hideDeleteModal() {
    if (!contextMenuRef.current) {
        return;
    }
    contextMenuRef.current.hideDeleteModal();
}

/**
 * Opens the Confirm delete action modal
 */
function showDeleteModal(reportID: string | undefined, reportAction: OnyxEntry<ReportAction>, shouldSetModalVisibility?: boolean, onConfirm?: OnConfirm, onCancel?: OnCancel) {
    if (!contextMenuRef.current || !reportID) {
        return;
    }
    contextMenuRef.current.showDeleteModal(reportID, reportAction, shouldSetModalVisibility, onConfirm, onCancel);
}

/**
 * Whether Context Menu is active for the Report Action.
 */
function isActiveReportAction(actionID: string | number): boolean {
    if (!contextMenuRef.current) {
        return false;
    }
    return contextMenuRef.current.isActiveReportAction(actionID);
}

function clearActiveReportAction() {
    if (!contextMenuRef.current) {
        return;
    }

    return contextMenuRef.current.clearActiveReportAction();
}

function handleHoldEducationalModal(performHold: () => void, moneyRequestChatReport: OnyxEntry<Report>): Promise<() => void> {
    if (!contextMenuRef.current) {
        return Promise.resolve(performHold);
    }
    return contextMenuRef.current.handleHoldEducationalModal(performHold, moneyRequestChatReport);
}

export {
    contextMenuRef,
    showContextMenu,
    hideContextMenu,
    isActiveReportAction,
    clearActiveReportAction,
    showDeleteModal,
    hideDeleteModal,
    handleHoldEducationalModal,
    registerEnsureContextMenuMounted,
};
export type {ContextMenuType, ReportActionContextMenu, ContextMenuAnchor};
