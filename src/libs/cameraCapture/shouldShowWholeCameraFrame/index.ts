import type ShouldShowWholeCameraFrame from './types';

// Tablets and phones here have displays aligned with the camera, so the photo's shape follows the window's orientation.
const shouldShowWholeCameraFrame: ShouldShowWholeCameraFrame = () => false;

export default shouldShowWholeCameraFrame;
