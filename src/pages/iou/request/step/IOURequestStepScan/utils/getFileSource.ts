import type {FileObject} from '@src/types/utils/Attachment';

/**
 * Returns a source URI for the given file.
 * On native, files have a `uri` property; on web, we create a blob URL.
 */
function getFileSource(file: FileObject): string {
    if (typeof file.uri === 'string') {
        return file.uri;
    }
    if (typeof Blob !== 'undefined' && file instanceof Blob) {
        return URL.createObjectURL(file);
    }
    return '';
}

export default getFileSource;
