import type {BaseReportActionContextMenuProps} from '@pages/inbox/report/ContextMenu/BaseReportActionContextMenu';

type MiniReportActionContextMenuProps = Omit<BaseReportActionContextMenuProps, 'isMini' | 'reportActions' | 'transaction' | 'onShouldKeepOpenChange'> & {
    /** Should the reportAction this menu is attached to have the appearance of being grouped with the previous reportAction? */
    displayAsGroup?: boolean;

    /** Called when the pointer enters or leaves the menu while it floats outside its row */
    onHoverChange?: (isHovered: boolean) => void;

    /** Called on a right-click on the menu while it floats outside its row */
    onSecondaryInteraction?: (event: MouseEvent) => void;
};

export default MiniReportActionContextMenuProps;
