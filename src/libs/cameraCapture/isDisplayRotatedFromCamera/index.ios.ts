import isTablet from '@libs/isTablet';
import isTabletSizedWindow from '@libs/isTablet/isTabletSizedWindow';

import type IsDisplayRotatedFromCamera from './types';

/**
 * A phone with a window as big as a tablet's is an unfolded iPhone Duo, whose inner display is mounted a quarter turn from
 * the camera. Its photos are wide in a portrait window and tall in a landscape one. VisionCamera doesn't report the
 * rotation it applies (react-native-vision-camera#4251), so this is inferred from the window. An iPad's display is aligned
 * with its camera.
 */
const isDisplayRotatedFromCamera: IsDisplayRotatedFromCamera = (windowWidth, windowHeight) => !isTablet() && isTabletSizedWindow(windowWidth, windowHeight);

export default isDisplayRotatedFromCamera;
