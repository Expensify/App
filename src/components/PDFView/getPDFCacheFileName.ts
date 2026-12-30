import {createHash} from 'react-native-quick-crypto';

/**
 * Names the stored copy of a PDF after its address without the session token. The token changes with every new session,
 * so a name made from the whole address would not find a PDF that is still on the device.
 * It is a hash because an address can be longer than a file name may be, and because the viewer's error text holds the
 * file path, which must not contain words from the address that look like a password request.
 */
function getPDFCacheFileName(sourceURL: string): string {
    const addressWithoutToken = sourceURL.replace(/[?&]encryptedAuthToken=[^&]*/, '');
    return `${createHash('sha256').update(addressWithoutToken).digest('hex')}.pdf`;
}

export default getPDFCacheFileName;
