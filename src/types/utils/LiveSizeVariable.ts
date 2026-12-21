import type {DimensionValue} from 'react-native';

/** A pane size that web paints mid-drag as a CSS variable. Native has no drag, so its variant only ever returns the committed size. */
type LiveSizeVariable = {
    /** On the document root, so modals portaled over a pane follow the drag along with the pane. */
    write: (size: number) => void;

    clear: () => void;

    /** The size painted ahead of React, `undefined` when none is. */
    read: () => number | undefined;

    /** A CSS reference to the live size mid-drag and to the committed `size` otherwise, for composing into a larger CSS expression. */
    getReference: (size: number) => string;

    /** The live size mid-drag, the committed `size` otherwise, plus `offset`. */
    getStyleValue: (size: number, offset?: number) => DimensionValue;
};

export default LiveSizeVariable;
