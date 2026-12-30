import type {WebDragEvent} from '@src/types/utils/PlatformTypes';

type DragAndDropParams = {
    dropZone: React.MutableRefObject<HTMLDivElement | null>;
    onDrop?: (event: WebDragEvent) => void;
    shouldAllowDrop?: boolean;
    isDisabled?: boolean;
    shouldAcceptDrop?: (event: WebDragEvent) => boolean;
    shouldStopPropagation?: boolean;
    shouldHandleDragEvent?: boolean;
};

type DragAndDropResult = {
    isDraggingOver: boolean;
};

type UseDragAndDrop = (params: DragAndDropParams) => DragAndDropResult;

export default UseDragAndDrop;
