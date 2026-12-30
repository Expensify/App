/** Adds a class to the document body and returns a function that removes it. Does nothing on native. */
type AddBodyClass = (className: string) => () => void;

export default AddBodyClass;
