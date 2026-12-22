import type {ContextMenuAnchor, ContextMenuType} from '@pages/inbox/report/ContextMenu/ReportActionContextMenu';

type ContextMenuPreviewProps = {
    /** What the context menu was opened on */
    type: ContextMenuType | undefined;

    /** The chat the context menu belongs to */
    reportID: string | undefined;

    /** The pressed element */
    anchor: ContextMenuAnchor;

    /** Height the context menu sheet takes at the bottom of the screen, 0 until it is measured */
    sheetHeight: number;

    /** Opens the previewed chat */
    openChat: () => void;
};

export default ContextMenuPreviewProps;
