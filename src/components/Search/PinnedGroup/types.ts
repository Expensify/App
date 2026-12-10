import type {StyleProp, ViewStyle} from 'react-native';

type PinnedGroupProps = React.PropsWithChildren<{
    /** Row or header horizontal padding the group covers. */
    edgeInset: number;

    /** Used only while pins hold, and never on native. */
    style?: StyleProp<ViewStyle>;
}>;

export default PinnedGroupProps;
