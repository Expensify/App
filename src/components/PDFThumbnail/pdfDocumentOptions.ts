// Use a root-relative URL so the CMap files (needed to render non-Latin fonts) resolve against
// the server root instead of the current deep route. Shared by every react-pdf <Document> in the app.
const PDF_DOCUMENT_OPTIONS = {
    cMapUrl: '/cmaps/',
    cMapPacked: true,
    // Let the browser decode the photos inside PDFs. pdf.js 5 turns this off in Chrome because of two Chrome bugs, both fixed in Chrome 133.
    // Without it, a scanned page is decoded in JavaScript and shows about half a second later. pdf.js 6 turns it on by itself.
    isImageDecoderSupported: true,
};

export default PDF_DOCUMENT_OPTIONS;
