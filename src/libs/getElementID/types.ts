/** Returns the id attribute of a DOM element, or undefined when the value isn't one, which is always the case on native. */
type GetElementID = (element: unknown) => string | undefined;

export default GetElementID;
