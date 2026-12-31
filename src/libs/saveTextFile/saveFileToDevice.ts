/** Type-resolution base; never called on web (saveTextFile downloads through the browser there). */
import type {SaveFileToDevice} from './types';

const saveFileToDevice: SaveFileToDevice = () => Promise.reject(new Error('Saving a file to the device is not supported on web'));

export default saveFileToDevice;
