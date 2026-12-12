/** Whether the app's display is mounted a quarter turn from the camera, for a window of this size */
type IsDisplayRotatedFromCamera = (windowWidth: number, windowHeight: number) => boolean;

export default IsDisplayRotatedFromCamera;
