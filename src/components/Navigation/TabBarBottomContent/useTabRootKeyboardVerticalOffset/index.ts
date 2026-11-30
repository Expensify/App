/** Android reserves a row for its bar, and on web the footer drops its tab bar padding while the bar is under the keyboard instead. */
function useTabRootKeyboardVerticalOffset(): number {
    return 0;
}

export default useTabRootKeyboardVerticalOffset;
