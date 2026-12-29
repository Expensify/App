import type {ComponentRef} from 'react';
// eslint-disable-next-line no-restricted-imports
import type {Text} from 'react-native';

// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- This ref can hold a native or web element. The caller chooses the element type needed at the point of use.
const textRef = (ref: React.RefObject<ComponentRef<typeof Text> | HTMLElement | null>) => ref as React.RefObject<ComponentRef<typeof Text> | null>;

export default textRef;
