import type {WebDragEvent} from '@src/types/utils/PlatformTypes';

/**
 * Whether the dragged content contains files, which is the only payload our drop zones handle.
 */
function shouldAcceptDrop(event: WebDragEvent): boolean {
    return !!event.dataTransfer?.types.some((type) => type === 'Files');
}

// eslint-disable-next-line hosted/prefer-default-export
export {shouldAcceptDrop};
