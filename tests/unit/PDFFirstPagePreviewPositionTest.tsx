/* eslint-disable testing-library/no-unnecessary-act -- This test drives a react-dom root directly, so render, load and unmount must be wrapped in act. */
import PDFFirstPagePreview from '@components/PDFView/PDFFirstPagePreview.web';

import type {Root} from 'react-dom/client';

import React, {act} from 'react';
import {createRoot} from 'react-dom/client';

const VIEWER_HEIGHT = 968;

// PDFPreviewer adds this much border to the height of a page
const PAGE_BORDERS = 18;

describe('PDFFirstPagePreview', () => {
    let root: Root;

    async function loadPreview(pageHeight: number) {
        // jsdom has no layout, so the heights the browser would measure are set here
        jest.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(VIEWER_HEIGHT);
        jest.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(pageHeight);
        const container = document.createElement('div');
        root = createRoot(container);
        await act(async () => root.render(<PDFFirstPagePreview uri="blob:stored-preview" />));
        const page = container.querySelector('img');
        if (!page) {
            throw new Error('The preview did not render a picture');
        }
        await act(async () => page.dispatchEvent(new Event('load')));
        return page;
    }

    afterEach(async () => {
        await act(async () => root.unmount());
        jest.restoreAllMocks();
    });

    it.each([
        ['is taller than the viewer', 1307],
        ['fills the viewer only with its borders', VIEWER_HEIGHT - PAGE_BORDERS],
    ])('shows a page that %s', async (_case, pageHeight) => {
        // Given a stored picture of a page that fills the viewer
        // When the picture has loaded
        const page = await loadPreview(pageHeight);

        // Then it shows, because the viewer starts such a page at the top whatever the page count is
        expect(page.style.visibility).not.toBe('hidden');
    });

    it('does not show a page that is shorter than the viewer', async () => {
        // Given a stored picture of a landscape page in a tall window
        // When the picture has loaded
        const page = await loadPreview(780);

        // Then it stays hidden, because the viewer centers this page when it is the only one and starts it at the top
        // when more pages follow, and the picture would jump if it stood in the other place
        expect(page.style.visibility).toBe('hidden');
    });
});
