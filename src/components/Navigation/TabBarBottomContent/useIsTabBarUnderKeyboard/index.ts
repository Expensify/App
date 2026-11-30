/** Native tab roots are lifted past the tab bar by their KeyboardAvoidingView instead. */
function useIsTabBarUnderKeyboard(): boolean {
    return false;
}

export default useIsTabBarUnderKeyboard;
