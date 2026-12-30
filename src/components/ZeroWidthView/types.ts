type ZeroWidthViewProps = {
    /** Text of the comment. A zero-width space is rendered before it when it starts with an emoji */
    text?: string;

    /** Whether the comment is grouped with the previous one, in which case nothing is rendered */
    displayAsGroup?: boolean;
};

export default ZeroWidthViewProps;
