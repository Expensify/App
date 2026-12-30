/** Only Android leaves the report list to move with the keyboard, see index.android.ts. */
function useIsKeyboardOpenForOtherInput(): boolean {
    return false;
}

export default useIsKeyboardOpenForOtherInput;
