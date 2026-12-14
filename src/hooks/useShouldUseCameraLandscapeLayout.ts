/**
 * Whether a camera screen uses its landscape layout, with the controls beside the preview.
 */
import isDisplayRotatedFromCamera from '@libs/cameraCapture/isDisplayRotatedFromCamera';
import isTablet from '@libs/isTablet';

import useWindowDimensions from './useWindowDimensions';

/**
 * Unlike useIsInLandscapeMode, a phone held sideways keeps this layout in a tablet-sized window, so the camera on an Android
 * foldable unfolded after the app started stays as it was. Only the unfolded iPhone Duo leaves it: its photo is tall in a
 * landscape window, so the viewfinder fits inside the screen instead.
 */
function useShouldUseCameraLandscapeLayout(): boolean {
    const {windowWidth, windowHeight} = useWindowDimensions();

    return !isTablet() && !isDisplayRotatedFromCamera(windowWidth, windowHeight) && windowWidth > windowHeight;
}

export default useShouldUseCameraLandscapeLayout;
