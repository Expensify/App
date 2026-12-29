import type ShouldUseOptionRowAsMaskedRadio from './types';

// iOS ignores accessibilityLabelledBy, so the circle can't be named from the option text there
const shouldUseOptionRowAsMaskedRadio: ShouldUseOptionRowAsMaskedRadio = () => true;

export default shouldUseOptionRowAsMaskedRadio;
