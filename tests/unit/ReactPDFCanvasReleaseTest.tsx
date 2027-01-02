/**
 * Covers patches/react-pdf: the canvas of a PDF page has to give its memory back when the page unmounts, and only then.
 */
/* eslint-disable testing-library/no-unnecessary-act -- This test drives a react-dom root directly, so render and unmount must be wrapped in act. */
import type {PageViewport, PDFPageProxy, RenderTask} from 'pdfjs-dist';
import type {ReactNode} from 'react';
import type * as CanvasModule from 'react-pdf/dist/Page/Canvas.js';
import type * as PageContextModule from 'react-pdf/dist/PageContext.js';

import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
import {Freeze} from 'react-freeze';

import createMock from '../utils/createMock';

// The shared mock never hides its children, and this test needs a screen that really freezes
jest.unmock('react-freeze');

// PDF.js creates a DOMMatrix while it loads and jsdom has none, so react-pdf can only be loaded after this
Object.assign(globalThis, {DOMMatrix: class {}});
const {default: Canvas} = jest.requireActual<typeof CanvasModule>('react-pdf/dist/Page/Canvas.js');
const {default: PageContext} = jest.requireActual<typeof PageContextModule>('react-pdf/dist/PageContext.js');

const PAGE_WIDTH = 600;
const PAGE_HEIGHT = 800;

const pageContext = createMock<React.ContextType<typeof PageContext>>({
    devicePixelRatio: 1,
    page: createMock<PDFPageProxy>({
        cleanup: () => true,
        getViewport: () => createMock<PageViewport>({width: PAGE_WIDTH, height: PAGE_HEIGHT}),
        render: () => createMock<RenderTask>({promise: Promise.resolve(), cancel: () => {}}),
    }),
    renderForms: false,
    renderTextLayer: false,
    rotate: 0,
    scale: 1,
});

function PDFPageCanvas() {
    return (
        <PageContext.Provider value={pageContext}>
            <Canvas />
        </PageContext.Provider>
    );
}

async function renderOnWeb(element: ReactNode) {
    const container = document.createElement('div');
    const root = createRoot(container);
    const rerender = (nextElement: ReactNode) => act(async () => root.render(nextElement));
    await rerender(element);
    const canvas = container.querySelector('canvas');
    if (!canvas) {
        throw new Error('The PDF page did not render a canvas');
    }
    return {canvas, rerender, unmount: () => act(async () => root.unmount())};
}

describe('react-pdf canvas', () => {
    beforeEach(() => {
        jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('releases its memory when the page unmounts', async () => {
        // Given a PDF page drawn at full size
        const {canvas, unmount} = await renderOnWeb(<PDFPageCanvas />);
        expect([canvas.width, canvas.height]).toEqual([PAGE_WIDTH, PAGE_HEIGHT]);

        // When the user moves on to another receipt and the page unmounts
        await unmount();

        // Then the canvas is empty, because browsers keep the memory of a full-size canvas even after it leaves the document
        expect([canvas.width, canvas.height]).toEqual([0, 0]);
    });

    it('stays drawn when its screen is frozen and shown again', async () => {
        // Given a PDF page drawn on a screen that freezes in the background, like the Inbox and Spend tabs
        const {canvas, rerender, unmount} = await renderOnWeb(
            <Freeze freeze={false}>
                <PDFPageCanvas />
            </Freeze>,
        );

        // When the user switches to another tab and comes back
        await rerender(
            <Freeze freeze>
                <PDFPageCanvas />
            </Freeze>,
        );
        expect(canvas.style.display).toBe('none');
        await rerender(
            <Freeze freeze={false}>
                <PDFPageCanvas />
            </Freeze>,
        );

        // Then the page is still drawn, because nothing draws it again after a freeze and clearing it would leave it blank
        expect([canvas.width, canvas.height]).toEqual([PAGE_WIDTH, PAGE_HEIGHT]);
        await unmount();
    });
});
