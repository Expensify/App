import type ShouldUseOptionRowAsMaskedRadio from './types';

// On the web the circle stays the radio and takes focus, and aria-labelledby names it from the option text with an ID
const shouldUseOptionRowAsMaskedRadio: ShouldUseOptionRowAsMaskedRadio = () => false;

export default shouldUseOptionRowAsMaskedRadio;
