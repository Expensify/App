import type PopoverProps from '@components/Popover/types';

type FocusManagedMenuItem = {
    shouldSkipFocusRestore?: boolean;
    subMenuItems?: FocusManagedMenuItem[];
};

type UsePopoverMenuFocusManagementParams = {
    isVisible: boolean;
    menuItems: FocusManagedMenuItem[];
    restoreFocusType?: PopoverProps['restoreFocusType'];
    shouldEnableNewFocusManagement?: boolean;
};

type UsePopoverMenuFocusManagementResult = {
    effectiveRestoreFocusType?: PopoverProps['restoreFocusType'];
    handleModalHide: () => void;
    prepareForSelection: (item: FocusManagedMenuItem) => boolean;
    requestCloseAfterFocusPolicyCommit: (onModalClose: () => void | Promise<void>, shouldCloseAllModals?: boolean) => void;
    shouldUseNewFocusManagement: boolean;
};

export type {FocusManagedMenuItem, UsePopoverMenuFocusManagementParams, UsePopoverMenuFocusManagementResult};
