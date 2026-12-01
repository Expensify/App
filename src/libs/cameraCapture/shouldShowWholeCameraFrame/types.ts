/** Whether the receipt camera shows the whole camera frame instead of a viewfinder shaped like the photo, for a window of this size */
type ShouldShowWholeCameraFrame = (windowWidth: number, windowHeight: number) => boolean;

export default ShouldShowWholeCameraFrame;
