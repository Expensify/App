import TABLET_MIN_SCREEN_DIMENSION from './TABLET_MIN_SCREEN_DIMENSION';

/** Whether an app window is as big as a tablet's, whatever the device reports itself as. An unfolded foldable phone's window is. */
function isTabletSizedWindow(windowWidth: number, windowHeight: number): boolean {
    return Math.min(windowWidth, windowHeight) >= TABLET_MIN_SCREEN_DIMENSION;
}

export default isTabletSizedWindow;
