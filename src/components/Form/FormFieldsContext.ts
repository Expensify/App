import {createContext} from 'react';

/**
 * Whether the component is rendered inside `FormFields`. `FormFields` spaces its children with a gap, so shared inputs
 * that ship with their own outer margin read this to drop it and keep the gap between fields even.
 */
const FormFieldsContext = createContext(false);

export default FormFieldsContext;
