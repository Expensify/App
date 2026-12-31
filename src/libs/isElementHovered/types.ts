/** Whether the pointer is over a DOM element. Always false on native, which has no hover. */
type IsElementHovered = (element: unknown) => boolean;

export default IsElementHovered;
