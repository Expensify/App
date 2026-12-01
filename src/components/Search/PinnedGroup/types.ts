import type {StyleProp, ViewStyle} from 'react-native';

type PinnedGroupProps = React.PropsWithChildren<{
    /** Row or header horizontal padding the group covers. */
    edgeInset: number;

    /** Round top-left corner, like the header. */
    shouldRoundTop?: boolean;

    /** Used only while pins hold, and never on native. */
    style?: StyleProp<ViewStyle>;
}>;

export default PinnedGroupProps;
