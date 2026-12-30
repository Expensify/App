/** The focus-trap option that resolves once the trap container is visible. */
type CheckCanFocusTrap = (trapContainers: Array<HTMLElement | SVGElement>) => Promise<void>;

export default CheckCanFocusTrap;
