import type IsDisplayRotatedFromCamera from './types';

// Tablets and phones here have displays aligned with the camera, so the photo's shape follows the window's orientation.
const isDisplayRotatedFromCamera: IsDisplayRotatedFromCamera = () => false;

export default isDisplayRotatedFromCamera;
