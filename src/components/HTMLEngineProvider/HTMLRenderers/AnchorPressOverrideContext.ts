import {createContext} from 'react';

/** Lets a message override the press of selected anchors, by their href, without replacing the shared anchor renderer. */
const AnchorPressOverrideContext = createContext<((href: string, attributes?: Record<string, string>) => (() => void) | undefined) | undefined>(undefined);

export default AnchorPressOverrideContext;
