/** Open the original PDF without navigating the receipt's tab or exposing its opener. */
function openPDFInNewTab(url: string) {
    window.open(url, '_blank', 'noopener,noreferrer');
}

export default openPDFInNewTab;
