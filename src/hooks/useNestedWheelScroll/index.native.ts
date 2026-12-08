const NOOP = () => {};

/** Native scrollers take their own drags, so there is no wheel to keep from the report's list. */
function useNestedWheelScroll(): (element: unknown) => void {
    return NOOP;
}

export default useNestedWheelScroll;
