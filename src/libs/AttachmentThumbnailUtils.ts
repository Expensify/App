/**
 * Picks the thumbnail the attachment view can show while the full-size image downloads,
 * so an image the user already saw in the chat does not turn into a blank spinner.
 */
import type {AttachmentSource} from '@components/Attachments/types';

import CONST from '@src/CONST';
import type {FileObject} from '@src/types/utils/Attachment';
import type {Dimensions} from '@src/types/utils/Layout';

/** A cached chat thumbnail of an image the attachment view is about to download */
type AttachmentPreview = {
    /** URL of the thumbnail the chat already displayed */
    uri: string;

    /**
     * Longer side of the full image, in pixels. Only the longer side is kept, because the message stores the size
     * before EXIF rotation, so a portrait phone photo can come with its width and height swapped.
     */
    fullImageLongerSide: number;
};

// The backend returns thumbnails with a .jpg extension even for .png images, and those files don't
// exist for every PNG, so the chat shows the full PNG instead.
const PNG_THUMBNAIL_SUFFIX = /\.png\.(1024|320)\.jpg$/g;

// Natural size of each thumbnail ThumbnailImage has drawn, by URL. ThumbnailImage reads it so a thumbnail it already
// measured isn't drawn at a wrong size first, and the attachment view reads it to size the full image before it loads.
const thumbnailSizes = new Map<string, Dimensions>();

/** Returns the natural size of a thumbnail that was already drawn, if any. */
function getCachedThumbnailSize(url: string): Dimensions | undefined {
    return thumbnailSizes.get(url);
}

/** Remembers the natural size of a drawn thumbnail. */
function cacheThumbnailSize(url: string, size: Dimensions) {
    thumbnailSizes.set(url, size);
}

/**
 * Returns the thumbnail size to keep in state after the thumbnail loads. On the web the thumbnail can load again on every render,
 * so an equal size keeps the previous object, the state doesn't change, and the view doesn't render again in a loop.
 */
function getStableThumbnailSize(previous: Dimensions | undefined, next: Dimensions): Dimensions {
    return previous?.width === next.width && previous?.height === next.height ? previous : next;
}

/** Returns the URL the chat displays for an attachment thumbnail. */
function getChatThumbnailSource(previewSource: string): string {
    return previewSource.replaceAll(PNG_THUMBNAIL_SUFFIX, '.png');
}

/**
 * Returns the thumbnail to show while the full image loads, or undefined when there is nothing to gain or it can't be placed:
 * the thumbnail is the full image itself (PNG), the image is local, the view already shows the preview,
 * or the full image size is unknown, so the thumbnail would jump to another size once the full image is drawn.
 */
function getAttachmentPreview(
    previewSource: AttachmentSource | undefined,
    imageSource: AttachmentSource,
    isHighResolution: boolean,
    file: FileObject | undefined,
): AttachmentPreview | undefined {
    if (
        isHighResolution ||
        typeof previewSource !== 'string' ||
        typeof imageSource !== 'string' ||
        !previewSource ||
        CONST.ATTACHMENT_LOCAL_URL_PREFIX.some((prefix) => previewSource.startsWith(prefix))
    ) {
        return undefined;
    }
    const width = file && 'width' in file ? file.width : undefined;
    const height = file && 'height' in file ? file.height : undefined;
    if (!width || !height) {
        return undefined;
    }
    const thumbnailSource = getChatThumbnailSource(previewSource);
    if (thumbnailSource === imageSource) {
        return undefined;
    }
    return {uri: thumbnailSource, fullImageLongerSide: Math.max(width, height)};
}

/**
 * Returns the size of the full image, taking the orientation from the loaded thumbnail, which is already rotated,
 * and the scale from the full image's longer side. The thumbnail is drawn at this size so it covers the same area as the full image.
 */
function getPreviewContentSize(thumbnailSize: Dimensions, fullImageLongerSide: number): Dimensions {
    const scale = fullImageLongerSide / Math.max(thumbnailSize.width, thumbnailSize.height);
    return {width: thumbnailSize.width * scale, height: thumbnailSize.height * scale};
}

export {getChatThumbnailSource, getCachedThumbnailSize, cacheThumbnailSize, getStableThumbnailSize, getAttachmentPreview, getPreviewContentSize};
export type {AttachmentPreview};
