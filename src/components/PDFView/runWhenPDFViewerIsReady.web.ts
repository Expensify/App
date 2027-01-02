// The canvas of a react-pdf page. react-pdf gives it a width when it starts to draw the page and keeps it hidden until the
// page is drawn. The first canvas belongs to the first page the viewer shows.
const PDF_PAGE_CANVAS_SELECTOR = '.react-pdf__Page__canvas';

// react-pdf's Document. react-fast-pdf renders the password form outside of it, and makes the Document's wrapper
// transparent while the form shows.
const PDF_DOCUMENT_SELECTOR = '.react-pdf__Document';

/**
 * Calls onReady once, when the PDF viewer inside the container has something of its own to show: a drawn page or the
 * password form. react-fast-pdf has no callback for either (its only one is onLoadError), so it keeps watching the
 * container until then.
 *
 * @returns a cleanup function that stops watching the container
 */
function runWhenPDFViewerIsReady(container: HTMLElement, onReady: () => void): () => void {
    const isViewerReady = () => {
        const canvas = container.querySelector<HTMLElement>(PDF_PAGE_CANVAS_SELECTOR);
        const isPageDrawn = !!canvas?.style.width && canvas.style.visibility !== 'hidden';
        const isPasswordFormShown = container.querySelector(PDF_DOCUMENT_SELECTOR)?.parentElement?.style.opacity === '0';
        return isPageDrawn || isPasswordFormShown;
    };

    if (isViewerReady()) {
        onReady();
        return () => {};
    }

    const observer = new MutationObserver(() => {
        if (!isViewerReady()) {
            return;
        }
        observer.disconnect();
        onReady();
    });
    observer.observe(container, {childList: true, subtree: true, attributes: true, attributeFilter: ['style']});

    return () => observer.disconnect();
}

export default runWhenPDFViewerIsReady;
