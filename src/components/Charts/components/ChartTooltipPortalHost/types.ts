import type ChildrenProps from '@src/types/utils/ChildrenProps';

import type {StyleProp, ViewStyle} from 'react-native';

type ChartTooltipPortalHostProps = ChildrenProps & {
    /** Defaults to true. When true, tooltips rendered inside children are portaled into and clipped by this container. */
    enabled?: boolean;

    style?: StyleProp<ViewStyle>;
};

export default ChartTooltipPortalHostProps;
