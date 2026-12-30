import type CalculateWideRHPWidth from './types';

// Wide RHP is not displayed on native platforms.
const calculateWideRHPWidth: CalculateWideRHPWidth = () => 0;

export default calculateWideRHPWidth;
