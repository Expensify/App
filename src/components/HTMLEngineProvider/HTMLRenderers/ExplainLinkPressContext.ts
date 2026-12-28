import {createContext} from 'react';

/** Lets a message supply the action of its <explain-link>, which needs the report action that the HTML does not carry. */
const ExplainLinkPressContext = createContext<(() => void) | undefined>(undefined);

export default ExplainLinkPressContext;
