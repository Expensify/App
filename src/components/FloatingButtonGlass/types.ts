import type {StyleProp, ViewStyle} from 'react-native';

type FloatingButtonGlassProps = {
    /** The button's own color, which tints the glass behind its icon */
    tintColor: string;

    /** How strongly the color tints the glass, defaults to variables.floatingButtonGlassTintOpacity */
    tintOpacity?: number;

    /** The shape of the glass, defaults to the round floating button */
    style?: StyleProp<ViewStyle>;

    /** Whether the glass reacts to touches, as a button does. Defaults to true */
    isInteractive?: boolean;
};

export default FloatingButtonGlassProps;
