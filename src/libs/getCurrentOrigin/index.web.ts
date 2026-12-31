import type GetCurrentOrigin from './types';

const getCurrentOrigin: GetCurrentOrigin = () => window.location.origin;

export default getCurrentOrigin;
