/** Scrolls a DOM element into the visible area. Does nothing on native. */
type ScrollElementIntoView = (element: unknown, options: {behavior: 'smooth'; block: 'end'}) => void;

export default ScrollElementIntoView;
