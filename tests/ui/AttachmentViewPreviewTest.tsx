import {act, render} from '@testing-library/react-native';

import AttachmentView from '@components/Attachments/AttachmentView';
import ComposeProviders from '@components/ComposeProviders';
import type ImageViewProps from '@components/ImageView/types';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const mockImageViewRenders: ImageViewProps[] = [];

// Records what the attachment view hands to the image, which is where the thumbnail is drawn
jest.mock('@components/ImageView', () => ({
    __esModule: true,
    default: function MockImageView(props: ImageViewProps) {
        mockImageViewRenders.push(props);
        return null;
    },
}));

jest.mock('@components/VideoPlayerContexts/PlaybackContext', () => ({
    usePlaybackActionsContext: () => ({updateCurrentURLAndReportID: jest.fn()}),
}));

jest.mock('@hooks/useFirstRenderRoute', () => () => ({isFocused: false}));

const FULL_IMAGE_URL = 'https://staging.expensify.com/chat-attachments/1/w_abc.jpg';
const THUMBNAIL_URL = `${FULL_IMAGE_URL}.1024.jpg`;
const FALLBACK_URL = 'https://staging.expensify.com/chat-attachments/1/w_fallback.jpg';

function getLastImageViewProps() {
    const props = mockImageViewRenders.at(-1);
    if (!props) {
        throw new Error('ImageView was not rendered');
    }
    return props;
}

async function renderPhotoAttachment(size = {width: 3000, height: 4000}) {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <AttachmentView
                source={FULL_IMAGE_URL}
                previewSource={THUMBNAIL_URL}
                fallbackSource={FALLBACK_URL}
                file={{name: 'photo.jpg', ...size}}
                isAuthTokenRequired
                isUsedInAttachmentModal
                isFocused
            />
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
}

describe('AttachmentView chat thumbnail', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        mockImageViewRenders.length = 0;
    });

    it('hands the chat thumbnail to the image view while the full photo downloads', async () => {
        // Given an uploaded photo whose message carries its size, which the chat already showed as a thumbnail
        // When the attachment view opens it
        await renderPhotoAttachment();

        // Then the image view gets the thumbnail and the full image's longer side, so it can show the thumbnail at once
        // at the size the full photo will take
        expect(getLastImageViewProps().url).toBe(FULL_IMAGE_URL);
        expect(getLastImageViewProps().preview).toEqual({uri: THUMBNAIL_URL, fullImageLongerSide: 4000});
    });

    it('drops the thumbnail once the full photo fails and the view falls back to another image', async () => {
        // Given a photo shown with its chat thumbnail
        await renderPhotoAttachment();

        // When the full photo fails to load
        act(() => {
            getLastImageViewProps().onError?.();
        });
        await waitForBatchedUpdatesWithAct();

        // Then the view shows the fallback image without the thumbnail, which belongs to the photo that failed
        expect(getLastImageViewProps().url).toBe(FALLBACK_URL);
        expect(getLastImageViewProps().preview).toBeUndefined();
    });

    it('uses no thumbnail for a very large image, which already shows its own preview', async () => {
        // Given an image too large for the attachment view to load in full, which is shown from its preview instead
        // When the attachment view opens it
        await renderPhotoAttachment({width: 10000, height: 8000});

        // Then no chat thumbnail is drawn on top, because the preview it shows is the same picture
        expect(getLastImageViewProps().url).toBe(THUMBNAIL_URL);
        expect(getLastImageViewProps().preview).toBeUndefined();
    });
});
