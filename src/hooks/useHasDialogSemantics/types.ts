/**
 * Whether the container's `role` or `aria-modal` attribute marks it as a dialog, kept up to date as they change. Always false when `shouldObserve` is
 * false, and on native, where views have no such attributes.
 */
type UseHasDialogSemantics = (containerNode: unknown, shouldObserve: boolean) => boolean;

export default UseHasDialogSemantics;
