import type {BaseReportActionContextMenuProps} from '@pages/inbox/report/ContextMenu/BaseReportActionContextMenu';

type MiniReportActionContextMenuProps = Omit<BaseReportActionContextMenuProps, 'isMini' | 'reportActions' | 'transaction'> & {
    /** Should the reportAction this menu is attached to have the appearance of being grouped with the previous reportAction? */
    displayAsGroup?: boolean;

    /** Whether the reportAction is the first message at the top of the list, so the menu sits lower to stay below the header */
    isAtTopOfList?: boolean;
};

export default MiniReportActionContextMenuProps;
