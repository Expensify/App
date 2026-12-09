import type VerticalBarActionItemsProps from './types';

/** Only iOS has a vertical bar, so elsewhere the create and scan buttons are always the floating ones. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Shares the props of the iOS buttons, which have nothing to open or close here.
function VerticalBarActionItems(_props: VerticalBarActionItemsProps) {
    return null;
}

export default VerticalBarActionItems;
