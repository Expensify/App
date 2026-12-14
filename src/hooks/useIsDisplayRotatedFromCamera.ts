/**
 * Whether the app's display is mounted a quarter turn from the camera, as on the unfolded iPhone Duo. Its photo is then
 * shaped across the window, so the camera viewfinder fits inside its area instead of filling it.
 */
import isDisplayRotatedFromCamera from '@libs/cameraCapture/isDisplayRotatedFromCamera';

import useWindowDimensions from './useWindowDimensions';

function useIsDisplayRotatedFromCamera(): boolean {
    const {windowWidth, windowHeight} = useWindowDimensions();

    return isDisplayRotatedFromCamera(windowWidth, windowHeight);
}

export default useIsDisplayRotatedFromCamera;
