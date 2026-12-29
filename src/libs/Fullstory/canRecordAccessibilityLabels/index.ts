/**
 * Whether FullStory records accessibility labels on this platform. On the web it records `aria-label` as it is, even on
 * masked elements, so a label built from masked content would leak it.
 */
function canRecordAccessibilityLabels(): boolean {
    return true;
}

export default canRecordAccessibilityLabels;
