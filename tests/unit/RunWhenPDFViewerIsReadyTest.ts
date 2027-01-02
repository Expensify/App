import runWhenPDFViewerIsReady from '@components/PDFView/runWhenPDFViewerIsReady.web';

/** Mirrors the DOM react-fast-pdf renders while a PDF loads: react-pdf's Document inside a wrapper. */
function createViewer(): {wrapper: HTMLDivElement; pdfDocument: HTMLDivElement} {
    const wrapper = document.createElement('div');
    const pdfDocument = document.createElement('div');
    pdfDocument.className = 'react-pdf__Document';
    wrapper.appendChild(pdfDocument);
    return {wrapper, pdfDocument};
}

/** Mirrors the canvas of a react-pdf page, which has no size before react-pdf starts to draw it. */
function createPageCanvas(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.className = 'react-pdf__Page__canvas';
    return canvas;
}

/** Mirrors how react-pdf starts to draw a page: the canvas gets its size and stays hidden until the page is drawn. */
function startDrawing(canvas: HTMLCanvasElement) {
    canvas.style.setProperty('width', '1010px');
    canvas.style.setProperty('visibility', 'hidden');
}

function finishDrawing(canvas: HTMLCanvasElement) {
    canvas.style.removeProperty('visibility');
}

/** MutationObserver callbacks run as microtasks, so let them flush before asserting. */
async function flushMutationObservers() {
    await Promise.resolve();
}

describe('runWhenPDFViewerIsReady', () => {
    let container: HTMLDivElement;
    let onReady: jest.Mock;
    let disconnectSpy: jest.SpyInstance;

    beforeEach(() => {
        container = document.createElement('div');
        document.body.appendChild(container);
        onReady = jest.fn();
        disconnectSpy = jest.spyOn(MutationObserver.prototype, 'disconnect');
    });

    afterEach(() => {
        disconnectSpy.mockRestore();
        document.body.innerHTML = '';
    });

    it('waits until page 1 is drawn, then stops watching', async () => {
        // Given a PDF that is still loading
        const {wrapper, pdfDocument} = createViewer();
        container.appendChild(wrapper);
        runWhenPDFViewerIsReady(container, onReady);

        // When the PDF has loaded and the viewer adds page 1 and starts to draw it
        const canvas = createPageCanvas();
        pdfDocument.appendChild(canvas);
        await flushMutationObservers();
        startDrawing(canvas);
        await flushMutationObservers();

        // Then it keeps waiting, because the page is still blank
        expect(onReady).not.toHaveBeenCalled();
        expect(disconnectSpy).not.toHaveBeenCalled();

        // When page 1 is drawn
        finishDrawing(canvas);
        await flushMutationObservers();

        // Then the viewer is ready, and there is nothing left to wait for
        expect(onReady).toHaveBeenCalledTimes(1);
        expect(disconnectSpy).toHaveBeenCalledTimes(1);
    });

    it('keeps waiting when page 2 is drawn before page 1', async () => {
        // Given a loaded PDF whose first two pages are being drawn
        const {wrapper, pdfDocument} = createViewer();
        const firstPage = createPageCanvas();
        const secondPage = createPageCanvas();
        pdfDocument.append(firstPage, secondPage);
        container.appendChild(wrapper);
        startDrawing(firstPage);
        startDrawing(secondPage);
        runWhenPDFViewerIsReady(container, onReady);

        // When page 2 is drawn first
        finishDrawing(secondPage);
        await flushMutationObservers();

        // Then it keeps waiting, because page 1 is the page the user looks at
        expect(onReady).not.toHaveBeenCalled();

        // When page 1 is drawn too
        finishDrawing(firstPage);
        await flushMutationObservers();

        // Then the viewer is ready
        expect(onReady).toHaveBeenCalledTimes(1);
    });

    it('is ready when the password form shows', async () => {
        // Given a password-protected PDF that is still loading
        const {wrapper} = createViewer();
        container.appendChild(wrapper);
        runWhenPDFViewerIsReady(container, onReady);

        // When the viewer hides the document and renders the password form beside it
        wrapper.style.setProperty('opacity', '0');
        container.appendChild(document.createElement('form'));
        await flushMutationObservers();

        // Then the viewer is ready, because the user needs to see the form
        expect(onReady).toHaveBeenCalledTimes(1);
        expect(disconnectSpy).toHaveBeenCalledTimes(1);
    });

    it('is ready right away, without an observer, when page 1 is already drawn', () => {
        // Given a viewer that has drawn page 1
        const {wrapper, pdfDocument} = createViewer();
        const canvas = createPageCanvas();
        startDrawing(canvas);
        finishDrawing(canvas);
        pdfDocument.appendChild(canvas);
        container.appendChild(wrapper);
        const observeSpy = jest.spyOn(MutationObserver.prototype, 'observe');

        // When the PDF view starts to wait for it
        const cleanup = runWhenPDFViewerIsReady(container, onReady);
        cleanup();

        // Then it does not wait, and nothing is left running after cleanup
        expect(onReady).toHaveBeenCalledTimes(1);
        expect(observeSpy).not.toHaveBeenCalled();
        observeSpy.mockRestore();
    });

    it('stops watching when cleaned up before the PDF is drawn', async () => {
        // Given a PDF that is still loading
        const {wrapper, pdfDocument} = createViewer();
        container.appendChild(wrapper);
        const cleanup = runWhenPDFViewerIsReady(container, onReady);

        // When the user closes the PDF before page 1 is drawn
        cleanup();
        const canvas = createPageCanvas();
        startDrawing(canvas);
        finishDrawing(canvas);
        pdfDocument.appendChild(canvas);
        await flushMutationObservers();

        // Then the closed PDF view is not called
        expect(disconnectSpy).toHaveBeenCalledTimes(1);
        expect(onReady).not.toHaveBeenCalled();
    });
});
