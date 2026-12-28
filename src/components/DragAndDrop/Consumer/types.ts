import type {WebDragEvent} from '@src/types/utils/PlatformTypes';

import type {ReactNode} from 'react';

type DragAndDropConsumerProps = {
    children: ReactNode;

    /** Function to execute when an item is dropped in the drop zone. */
    onDrop?: (event: WebDragEvent) => void;
};

export default DragAndDropConsumerProps;
