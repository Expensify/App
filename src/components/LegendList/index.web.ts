import type {ComponentType} from 'react';

import {LegendList as WebLegendList} from '@legendapp/list/react-native';

/**
 * LegendList's web typings describe DOM props, styles and events, while its web build also takes the React Native
 * ones that a list passes on every platform. The native program type-checks those, so web leaves the props open.
 */
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the web typings reject the React Native props that the web build accepts
const LegendList = WebLegendList as unknown as ComponentType<Record<string, unknown>>;

/** Open for the same reason as the component, except for the rows, which take the item type like the native props do. */
type LegendListProps<ItemT> = Record<string, unknown> & {data?: readonly ItemT[]};

export default LegendList;
export type {LegendListProps};
