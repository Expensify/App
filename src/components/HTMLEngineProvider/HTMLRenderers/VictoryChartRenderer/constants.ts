/** Keys for cartesian data objects */
const X_KEY = 'x';
const Y_KEY_PREFIX = 'y';

/** Keys for polar data objects */
const LABEL_KEY = 'label';
const VALUE_KEY = 'value';
const COLOR_KEY = 'color';

const CHART_TYPE = {
    CARTESIAN: 'cartesian',
    POLAR: 'polar',
} as const;

const ORIENTATION = {
    HORIZONTAL: 'horizontal',
    VERTICAL: 'vertical',
} as const;

/**
 * Polar charts are circular but their design canvas is often taller than the
 * visible content, leaving dead space at the bottom. We clip the container
 * (not the content) so the chart renders at full fidelity while the unused
 * bottom portion is hidden.
 */
const POLAR_CONTAINER_HEIGHT_RATIO = 0.9;

/** Gap left between a left-axis label and the chart's outer edge when `padding.left` is shrunk to fit the label content. */
const LEFT_AXIS_LABEL_PADDING = 32;

/** Max gap between a left-axis label and the chart it labels, clamping the XML-provided `tickLabels.padding` when that value is larger. */
const LEFT_AXIS_LABEL_OFFSET_MAX = 2;

/** Max `tickcount` honored on a `<victoryaxis>`, because victory-native generates and draws one tick per count and an unbounded value exhausts memory. */
const AXIS_TICK_COUNT_MAX = 100;

export {
    X_KEY,
    Y_KEY_PREFIX,
    LABEL_KEY,
    VALUE_KEY,
    COLOR_KEY,
    CHART_TYPE,
    ORIENTATION,
    POLAR_CONTAINER_HEIGHT_RATIO,
    LEFT_AXIS_LABEL_PADDING,
    LEFT_AXIS_LABEL_OFFSET_MAX,
    AXIS_TICK_COUNT_MAX,
};
