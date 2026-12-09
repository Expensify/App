type GettingStartedSectionProps = {
    /** Reports whether the section shows, so Home can keep the Suggested slot hidden while it does. Undefined while that is not known yet. */
    onVisibilityChange?: (isVisible: boolean | undefined) => void;
};

export default GettingStartedSectionProps;
