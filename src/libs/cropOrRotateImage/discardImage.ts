/** Releases temporary image outputs rejected by the receipt size guard. */
function discardImage(uri: string): Promise<void> {
    if (uri.startsWith('blob:')) {
        URL.revokeObjectURL(uri);
    }
    return Promise.resolve();
}

export default discardImage;
