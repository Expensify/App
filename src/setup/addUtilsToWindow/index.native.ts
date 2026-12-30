import type AddUtilsToWindow from './types';

// The debug helpers live on `window` for the browser console, so only web installs them.
const addUtilsToWindow: AddUtilsToWindow = () => {};

export default addUtilsToWindow;
