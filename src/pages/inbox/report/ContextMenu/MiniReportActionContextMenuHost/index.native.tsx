import type ChildrenProps from '@src/types/utils/ChildrenProps';

// Native has no hover menu, so there is nothing to host
function MiniReportActionContextMenuHost({children}: ChildrenProps) {
    return children;
}

export default MiniReportActionContextMenuHost;
