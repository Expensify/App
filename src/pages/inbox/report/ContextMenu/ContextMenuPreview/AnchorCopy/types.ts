import type {ContextMenuAnchor} from '@pages/inbox/report/ContextMenu/ReportActionContextMenu';

type AnchorCopyProps = {
    /** The element to copy */
    anchor: ContextMenuAnchor;

    /** Size of the element on screen */
    width: number;
    height: number;

    /** Called once the copy has something to show */
    onReady: () => void;
};

export default AnchorCopyProps;
