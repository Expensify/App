/** Only Android's landscape keyboard leaves too little room for the composer, see index.android.ts. */
function useShouldHideComposerBehindKeyboard(): boolean {
    return false;
}

export default useShouldHideComposerBehindKeyboard;
