import {getAttachmentPreview, getChatThumbnailSource, getPreviewContentSize} from '@libs/AttachmentThumbnailUtils';

const JPG = 'https://staging.expensify.com/chat-attachments/1/w_abc.jpg';
const JPG_THUMBNAIL = `${JPG}.1024.jpg`;
const PNG = 'https://staging.expensify.com/chat-attachments/2/w_def.png';
const FILE = {name: 'photo.jpg', width: 3000, height: 4000};

describe('AttachmentThumbnailUtils', () => {
    describe('getChatThumbnailSource', () => {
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
    });

    describe('getPreviewContentSize', () => {
        it('takes the orientation from the thumbnail when the message swaps width and height', () => {
            // Given a portrait phone photo whose message says 4000x3000, because the size is stored before EXIF rotation
            // When sizing its 768x1024 thumbnail like the full image
            // Then the size is portrait, matching the rotated full image the view will draw
            expect(getPreviewContentSize({width: 768, height: 1024}, 4000)).toEqual({width: 3000, height: 4000});
        });
    });
});
