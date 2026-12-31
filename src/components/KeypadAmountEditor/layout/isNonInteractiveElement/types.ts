/** Whether the value is a DOM element that is neither a control nor inside one. Always false on native. */
type IsNonInteractiveElement = (element: unknown) => boolean;

export default IsNonInteractiveElement;
