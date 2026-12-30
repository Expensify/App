import getPDFCacheFileName from '@components/PDFView/getPDFCacheFileName';

import {getRulesDocumentSourceURL} from '@libs/PolicyUtils';

const RECEIPT_URL = 'https://www.expensify.com/receipts/w_1.pdf';
const MAX_FILE_NAME_LENGTH = 255;
// While it downloads, react-native-pdf adds this to the file name
const DOWNLOAD_SUFFIX = '.tmp';

describe('getPDFCacheFileName', () => {
    it('gives a PDF the same name after the session token changed', () => {
        // Given a PDF that was stored during an earlier session
        const storedName = getPDFCacheFileName(`${RECEIPT_URL}?encryptedAuthToken=old%2Btoken%3D`);

        // When its address gets the token of a new session
        const newName = getPDFCacheFileName(`${RECEIPT_URL}?encryptedAuthToken=new%2Btoken%3D`);

        // Then the name stays the same, so the stored copy is found
        expect(newName).toBe(storedName);
    });

    it('gives a PDF the same name with and without a token', () => {
        // Given an address without a token
        // When it is compared with the same address that has one
        // Then both name the same file, because they lead to the same PDF
        expect(getPDFCacheFileName(RECEIPT_URL)).toBe(getPDFCacheFileName(`${RECEIPT_URL}?encryptedAuthToken=token`));
    });

    it('gives another PDF another name', () => {
        // Given two PDFs opened during the same session
        // When only their addresses differ
        // Then they get different names, so one is never shown in place of the other
        expect(getPDFCacheFileName('https://www.expensify.com/receipts/w_2.pdf?encryptedAuthToken=token')).not.toBe(getPDFCacheFileName(`${RECEIPT_URL}?encryptedAuthToken=token`));
    });

    it('keeps parameters other than the token in the name', () => {
        // Given two addresses that differ only in a parameter after the token
        const firstName = getPDFCacheFileName(`${RECEIPT_URL}?encryptedAuthToken=token&version=1`);
        const secondName = getPDFCacheFileName(`${RECEIPT_URL}?encryptedAuthToken=token&version=2`);

        // When the token is left out of the name
        // Then the other parameter still counts
        expect(secondName).not.toBe(firstName);
    });

    it('gives a very long address a name that fits the file system', () => {
        // Given an address that is much longer than a file name may be
        const longURL = `https://www.expensify.com/chat-attachments/1/${'a'.repeat(2000)}.pdf`;

        // When it is turned into a name
        const name = getPDFCacheFileName(`${longURL}?encryptedAuthToken=old`);

        // Then the name is short enough, also during the download, and still does not depend on the token
        expect(name.length + DOWNLOAD_SUFFIX.length).toBeLessThanOrEqual(MAX_FILE_NAME_LENGTH);
        expect(getPDFCacheFileName(`${longURL}?encryptedAuthToken=new`)).toBe(name);
    });

    it('tells two long addresses apart that differ only at the start', () => {
        // Given two addresses with the same last 2000 characters, which a shortened address could not tell apart
        const sameEnd = `${'a'.repeat(2000)}.pdf?encryptedAuthToken=token`;

        // When both are turned into names
        const firstName = getPDFCacheFileName(`https://www.expensify.com/chat-attachments/1/${sameEnd}`);
        const secondName = getPDFCacheFileName(`https://www.expensify.com/chat-attachments/2/${sameEnd}`);

        // Then the names differ, because the whole address counts
        expect(secondName).not.toBe(firstName);
    });

    it('gives a replaced rules document a new name, but not a new token', () => {
        // Given the rules document of a workspace, which the API streams from an address with several parameters
        const documentURL = 'https://s3.amazonaws.com/policy-documents/rules-1.pdf';
        const storedName = getPDFCacheFileName(getRulesDocumentSourceURL(documentURL, '1', 'old'));

        // When the session changes, and when an admin replaces the document
        const nameWithNewToken = getPDFCacheFileName(getRulesDocumentSourceURL(documentURL, '1', 'new'));
        const nameOfReplacement = getPDFCacheFileName(getRulesDocumentSourceURL('https://s3.amazonaws.com/policy-documents/rules-2.pdf', '1', 'old'));

        // Then only the replacement is downloaded
        expect(nameWithNewToken).toBe(storedName);
        expect(nameOfReplacement).not.toBe(storedName);
    });

    it('takes no words from the address into the name', () => {
        // Given an address that contains the word the viewer looks for in errors to ask for a password
        // When it is turned into a name
        const name = getPDFCacheFileName('https://www.expensify.com/chat-attachments/1/password-list.pdf?encryptedAuthToken=token');

        // Then the word is gone, because on iOS the text of every load error holds the path of the file
        expect(name).toMatch(/^[0-9a-f]{64}\.pdf$/);
    });
});
