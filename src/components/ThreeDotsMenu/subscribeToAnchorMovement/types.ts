/** Calls `onMove` when the anchor's position or size in the window changes, and returns the function that stops it. Never calls it on native. */
type SubscribeToAnchorMovement = (anchor: unknown, onMove: () => void) => () => void;

export default SubscribeToAnchorMovement;
