import type {ViewStyle} from 'react-native';

/** Native doesn't pin, so pinning only reorders columns. */
const PINNED_GROUP_STYLE: ViewStyle | undefined = undefined;

function getPinnedLineStyle(): ViewStyle | undefined {
    return undefined;
}

function getPinnedGroupFlexStyle(): ViewStyle | undefined {
    return undefined;
}

function getPinnedDividerStyle(): React.CSSProperties | undefined {
    return undefined;
}

export {PINNED_GROUP_STYLE, getPinnedDividerStyle, getPinnedGroupFlexStyle, getPinnedLineStyle};
