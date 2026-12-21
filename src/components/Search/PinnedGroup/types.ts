import type {PinnedColumnSide} from '@libs/SearchPinnedColumnsUtils';

import type {StyleProp, ViewStyle} from 'react-native';

type PinnedGroupProps = React.PropsWithChildren<{
    /** Row or header horizontal padding the group covers at its edge. */
    edgeInset: number;

    /** Edge the group holds to. Defaults to the left. */
    side?: PinnedColumnSide;

    /** When the row is selected, the border uses `borderSelected` so it doesn't blend into the row's background. */
    isSelected?: boolean;

    /** Used only while pins hold, and never on native. */
    style?: StyleProp<ViewStyle>;
}>;

export default PinnedGroupProps;
