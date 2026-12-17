type GettingStartedSectionProps = {
    /** Reports whether the section shows (undefined while unknown), so Home can hide Suggested. */
    onVisibilityChange?: (isVisible: boolean | undefined) => void;
};

export default GettingStartedSectionProps;
