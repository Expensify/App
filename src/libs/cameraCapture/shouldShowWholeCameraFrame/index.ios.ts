import isTablet from '@libs/isTablet';
import isTabletSizedWindow from '@libs/isTablet/isTabletSizedWindow';

import type ShouldShowWholeCameraFrame from './types';

/**
 * A phone with a window as big as a tablet's is an unfolded iPhone Duo. Its inner display isn't aligned with the camera, so
 * its photos are wide in portrait too and a viewfinder shaped from the window's orientation would crop the preview.
 * VisionCamera doesn't report the rotation it applies, so the whole frame is shown there instead. An iPad's display is
 * aligned with its camera, so it keeps the photo-shaped viewfinder.
 */
const shouldShowWholeCameraFrame: ShouldShowWholeCameraFrame = (windowWidth, windowHeight) => !isTablet() && isTabletSizedWindow(windowWidth, windowHeight);

export default shouldShowWholeCameraFrame;
