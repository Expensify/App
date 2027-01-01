import type {ComponentRef} from 'react';
import type {View} from 'react-native';

// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- This ref can hold a native or web element. The caller chooses the element type needed at the point of use.
const viewRef = (ref: React.RefObject<ComponentRef<typeof View> | HTMLElement | null>) => ref as React.RefObject<ComponentRef<typeof View> | null>;

export default viewRef;
