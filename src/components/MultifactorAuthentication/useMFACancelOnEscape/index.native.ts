import type UseMFACancelOnEscape from './types';

// Native renders no focus trap, so nothing calls the returned callback.
const useMFACancelOnEscape: UseMFACancelOnEscape = () => () => false;

export default useMFACancelOnEscape;
