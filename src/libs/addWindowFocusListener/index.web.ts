import type AddWindowFocusListener from './types';

/**
 * Runs the callback whenever the browser window gets focus, for example when the user returns to the tab.
 */
const addWindowFocusListener: AddWindowFocusListener = (callback) => {
    window.addEventListener('focus', callback);

    return () => window.removeEventListener('focus', callback);
};

export default addWindowFocusListener;
