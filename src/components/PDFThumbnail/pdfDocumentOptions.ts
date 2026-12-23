// Use a root-relative URL so the CMap files (needed to render non-Latin fonts) resolve against
// the server root instead of the current deep route. Shared by every react-pdf <Document> in the app.
const PDF_DOCUMENT_OPTIONS = {
    cMapUrl: '/cmaps/',
    cMapPacked: true,
};

export default PDF_DOCUMENT_OPTIONS;
