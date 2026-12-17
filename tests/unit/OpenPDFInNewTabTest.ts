import type openPDFInNewTabType from '@libs/openPDFInNewTab';

// Jest resolves native variants by default; this suite covers opening a browser tab.
const {default: openPDFInNewTab} = jest.requireActual<{default: typeof openPDFInNewTabType}>('@libs/openPDFInNewTab/index.web.ts');

describe('openPDFInNewTab', () => {
    afterEach(() => jest.restoreAllMocks());

    it.each(['https://www.expensify.com/receipts/original.pdf?encryptedAuthToken=test', 'blob:https://new.expensify.com/local-pdf'])(
        'opens the original document safely without navigating the existing tab: %s',
        (sourceURL) => {
            // Given an original PDF URL, which may already carry authentication or refer to a local upload
            const open = jest.spyOn(window, 'open').mockReturnValue(null);
            const currentURL = window.location.href;

            // When the user requests a separate tab
            openPDFInNewTab(sourceURL);

            // Then even a blocked popup does not navigate the receipt tab or expose its opener
            expect(open).toHaveBeenCalledWith(sourceURL, '_blank', 'noopener,noreferrer');
            expect(window.location.href).toBe(currentURL);
        },
    );
});
