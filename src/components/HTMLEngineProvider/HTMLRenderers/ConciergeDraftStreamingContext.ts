import {createContext} from 'react';

/**
 * Whether the HTML belongs to a Concierge reply that is still streaming. Blocks that appear in one step while
 * streaming, such as tables and code blocks, fade in.
 */
const ConciergeDraftStreamingContext = createContext<boolean>(false);

export default ConciergeDraftStreamingContext;
