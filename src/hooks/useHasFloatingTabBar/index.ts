/** Only iPadOS puts the tab bar in a floating bar at the top, so elsewhere it never is. */
function useHasFloatingTabBar(): boolean {
    return false;
}

export default useHasFloatingTabBar;
