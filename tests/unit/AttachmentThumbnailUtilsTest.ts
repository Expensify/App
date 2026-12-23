import {getAttachmentPreview, getChatThumbnailSource, getPreviewContentSize, getStableThumbnailSize} from '@libs/AttachmentThumbnailUtils';

const JPG = 'https://staging.expensify.com/chat-attachments/1/w_abc.jpg';
const JPG_THUMBNAIL = `${JPG}.1024.jpg`;
const PNG = 'https://staging.expensify.com/chat-attachments/2/w_def.png';
const FILE = {name: 'photo.jpg', width: 3000, height: 4000};

describe('AttachmentThumbnailUtils', () => {
    describe('getChatThumbnailSource', () => {
        it('keeps a JPG thumbnail URL as it is', () => {
            // Given a JPG thumbnail, which the backend always generates
            // When resolving the URL the chat displays
            // Then the thumbnail itself is used
            expect(getChatThumbnailSource(JPG_THUMBNAIL)).toBe(JPG_THUMBNAIL);
        });

        it('uses the full PNG instead of its thumbnail', () => {
            // Given a PNG thumbnail URL, which the backend names .png.1024.jpg
            // When resolving the URL the chat displays
            // Then the full PNG is used, matching what the chat renders
            expect(getChatThumbnailSource(`${PNG}.1024.jpg`)).toBe(PNG);
            expect(getChatThumbnailSource(`${PNG}.320.jpg`)).toBe(PNG);
        });
    });

    describe('getAttachmentPreview', () => {
        it('returns the cached chat thumbnail with the longer side of a JPG', () => {
            // Given a JPG whose thumbnail the chat has already shown, with its size in the message
            // When the attachment view opens the full image
            // Then the thumbnail is used, with only the longer side, since the message may swap width and height
            expect(getAttachmentPreview(JPG_THUMBNAIL, JPG, false, FILE)).toEqual({uri: JPG_THUMBNAIL, fullImageLongerSide: 4000});
        });

        it('skips a PNG because the chat already shows the full file', () => {
            // Given a PNG, where the chat displays the full file
            // When the attachment view opens it
            // Then there is no thumbnail, since the full image is already cached
            expect(getAttachmentPreview(`${PNG}.1024.jpg`, PNG, false, FILE)).toBeUndefined();
        });

        it('skips high resolution images that already display the preview', () => {
            // Given a high resolution image, which the view renders from its preview
            // When resolving the thumbnail
            // Then none is used, so the preview is not drawn twice
            expect(getAttachmentPreview(JPG_THUMBNAIL, JPG, true, FILE)).toBeUndefined();
        });

        it('skips images without a known size', () => {
            // Given a message that doesn't carry the image size
            // When resolving the thumbnail
            // Then none is used, because it can't be drawn at the size the full image will take, and would jump at the swap
            expect(getAttachmentPreview(JPG_THUMBNAIL, JPG, false, {name: 'photo.jpg'})).toBeUndefined();
            expect(getAttachmentPreview(JPG_THUMBNAIL, JPG, false, undefined)).toBeUndefined();
            expect(getAttachmentPreview(JPG_THUMBNAIL, JPG, false, {name: 'photo.jpg', width: 3000})).toBeUndefined();
        });

        it('skips local files and missing previews', () => {
            // Given an upload that is still local, or no preview at all
            // When resolving the thumbnail
            // Then none is used, because there is no remote thumbnail to reuse
            expect(getAttachmentPreview('blob:https://new.expensify.com/1', 'blob:https://new.expensify.com/2', false, FILE)).toBeUndefined();
            expect(getAttachmentPreview(undefined, JPG, false, FILE)).toBeUndefined();
            expect(getAttachmentPreview('', JPG, false, FILE)).toBeUndefined();
            expect(getAttachmentPreview(12, JPG, false, FILE)).toBeUndefined();
        });

        it('skips images whose full source is a bundled asset', () => {
            // Given an image the app ships with, whose source is an asset number instead of a URL
            // When resolving the thumbnail
            // Then none is used, because the asset is already on the device and has no download to cover
            expect(getAttachmentPreview(JPG_THUMBNAIL, 12, false, FILE)).toBeUndefined();
        });
    });

    describe('getPreviewContentSize', () => {
        it('takes the orientation from the thumbnail when the message swaps width and height', () => {
            // Given a portrait phone photo whose message says 4000x3000, because the size is stored before EXIF rotation
            // When sizing its 768x1024 thumbnail like the full image
            // Then the size is portrait, matching the rotated full image the view will draw
            expect(getPreviewContentSize({width: 768, height: 1024}, 4000)).toEqual({width: 3000, height: 4000});
        });

        it('scales a small image to its own size', () => {
            // Given an 800x600 image, smaller than the thumbnail limit
            // When sizing its thumbnail like the full image
            // Then the thumbnail takes the full image size, so it doesn't jump once the full image is drawn
            expect(getPreviewContentSize({width: 800, height: 600}, 800)).toEqual({width: 800, height: 600});
        });
    });

    describe('getStableThumbnailSize', () => {
        it('keeps the previous size object when the thumbnail loads again at the same size', () => {
            // Given a thumbnail whose size is already in state
            const previous = {width: 768, height: 1024};

            // When the web fires onLoad for it again, which it can do on every render
            const size = getStableThumbnailSize(previous, {width: 768, height: 1024});

            // Then the same object comes back, so the state doesn't change and the view doesn't render again in a loop
            expect(size).toBe(previous);
        });

        it('takes the new size when it differs', () => {
            // Given a thumbnail with no size yet, or a different one
            // When it loads
            // Then the new size is kept, so the full image gets placed from it
            expect(getStableThumbnailSize(undefined, {width: 768, height: 1024})).toEqual({width: 768, height: 1024});
            expect(getStableThumbnailSize({width: 1024, height: 768}, {width: 768, height: 1024})).toEqual({width: 768, height: 1024});
            expect(getStableThumbnailSize({width: 768, height: 900}, {width: 768, height: 1024})).toEqual({width: 768, height: 1024});
        });
    });
});
