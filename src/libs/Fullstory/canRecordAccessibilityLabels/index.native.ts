/**
 * FullStory's mobile SDKs only record a view's class name, its `fs-mask`/`fs-unmask` class, `testID` and the `data-*`
 * attributes of its selector, not its accessibility label or hint. Native labels can keep masked text, so screen readers
 * still get a chat's sender, time and previews.
 */
function canRecordAccessibilityLabels(): boolean {
    return false;
}

export default canRecordAccessibilityLabels;
