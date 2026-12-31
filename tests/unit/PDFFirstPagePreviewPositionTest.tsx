/* eslint-disable testing-library/no-unnecessary-act -- This test drives a react-dom root directly, so render, resize and unmount must be wrapped in act. */
import PDFFirstPagePreview from '@components/PDFView/PDFFirstPagePreview.web';

import type {Root} from 'react-dom/client';

import React, {act} from 'react';
import {createRoot} from 'react-dom/client';

const VIEWER_HEIGHT = 968;

// PDFPreviewer adds this much border to the height of a page
const PAGE_BORDERS = 18;

const originalResizeObserver = global.ResizeObserver;

describe('PDFFirstPagePreview', () => {
    let root: Root;
    let viewerHeight: number;
    let pageHeight: number;
    let observers: Array<{notify: () => void; targets: Element[]}>;

    beforeEach(() => {
        // jsdom has no layout, so the heights the browser would measure are set here
        viewerHeight = VIEWER_HEIGHT;
        pageHeight = 0;
        jest.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(() => viewerHeight);
        jest.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(() => pageHeight);

        observers = [];
        global.ResizeObserver = class {
            private readonly observer: {notify: () => void; targets: Element[]};

            constructor(callback: ResizeObserverCallback) {
                this.observer = {notify: () => callback([], this), targets: []};
                observers.push(this.observer);
            }

            observe(target: Element) {
                this.observer.targets.push(target);
            }

            unobserve(target: Element) {
                this.observer.targets = this.observer.targets.filter((observedTarget) => observedTarget !== target);
            }

            disconnect() {
                this.observer.targets = [];
            }
        };
    });

    afterEach(async () => {
        await act(async () => root.unmount());
        jest.restoreAllMocks();
        global.ResizeObserver = originalResizeObserver;
    });

    /** Reports a new size of an element the way the browser does, only to the observers that watch it */
    async function reportResize(element: Element | null) {
        await act(async () => {
            for (const {notify, targets} of observers) {
                if (!element || !targets.includes(element)) {
                    continue;
                }
                notify();
            }
        });
    }

    async function resizeViewer(page: HTMLImageElement, newViewerHeight: number) {
        viewerHeight = newViewerHeight;
        await reportResize(page.parentElement);
    }

    async function loadPreview(loadedPageHeight: number) {
        const container = document.createElement('div');
        root = createRoot(container);
        await act(async () => root.render(<PDFFirstPagePreview uri="blob:stored-preview" />));
        const page = container.querySelector('img');
        if (!page) {
            throw new Error('The preview did not render a picture');
        }
        // The page has no height until its picture has loaded
        pageHeight = loadedPageHeight;
        await reportResize(page);
        return page;
    }

    it.each([
        ['is taller than the viewer', 1307],
        ['fills the viewer only with its borders', VIEWER_HEIGHT - PAGE_BORDERS],
    ])('shows a page that %s', async (_case, loadedPageHeight) => {
        // Given a stored picture of a page that fills the viewer
        // When the picture has loaded
        const page = await loadPreview(loadedPageHeight);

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

    it('hides the page when the viewer grows taller than it', async () => {
        // Given a picture of a page that fills the viewer
        const page = await loadPreview(780);
        await resizeViewer(page, 738);
        expect(page.style.visibility).not.toBe('hidden');

        // When the window gets taller while the PDF is still loading
        await resizeViewer(page, VIEWER_HEIGHT);

        // Then it hides, because the viewer would now center this page when it is the only one
        expect(page.style.visibility).toBe('hidden');
    });

    it('shows the page when the viewer shrinks until the page fills it', async () => {
        // Given a picture of a page that is shorter than the viewer
        const page = await loadPreview(780);
        expect(page.style.visibility).toBe('hidden');

        // When the window gets shorter while the PDF is still loading
        await resizeViewer(page, 738);

        // Then it shows, because the viewer now starts this page at the top
        expect(page.style.visibility).not.toBe('hidden');
    });

    it('hides the page when a narrower window makes it shorter than the viewer', async () => {
        // Given a picture of a page that fills the viewer
        const page = await loadPreview(VIEWER_HEIGHT);
        expect(page.style.visibility).not.toBe('hidden');

        // When the window gets narrower, so the page gets smaller in the same viewer height
        pageHeight = 780;
        await reportResize(page);

        // Then it hides
        expect(page.style.visibility).toBe('hidden');
    });
});
