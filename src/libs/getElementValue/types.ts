/** Returns the text a DOM field holds, or undefined when the element has none, which is always the case on native. */
type GetElementValue = (element: unknown) => string | undefined;

export default GetElementValue;
