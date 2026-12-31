import type ResetButtonHoverState from './types';

// No-op on native, hover states don't exist on mobile
const resetButtonHoverState: ResetButtonHoverState = () => {};

export default resetButtonHoverState;
