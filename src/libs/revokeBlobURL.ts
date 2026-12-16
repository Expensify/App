/**
 * Releases a web `blob:` object URL once nothing reads it anymore. Until it is revoked, the browser keeps the whole file
 * it points to in memory for as long as the tab is open. Other URIs (native `file://`, `data:` and remote URLs) don't
 * hold anything that needs releasing, so they are ignored.
 */
function revokeBlobURL(uri: string | undefined): void {
    if (!uri?.startsWith('blob:')) {
        return;
    }
    URL.revokeObjectURL(uri);
}

export default revokeBlobURL;
