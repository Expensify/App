import type {ComponentRef} from 'react';
// eslint-disable-next-line no-restricted-imports
import type {Text} from 'react-native';

// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- React.RefObject is invariant, so narrowing a shared native/web ref union to one element ref cannot be proven statically and stays isolated in this boundary helper.
const textRef = (ref: React.RefObject<ComponentRef<typeof Text> | HTMLElement | null>) => ref as React.RefObject<ComponentRef<typeof Text> | null>;

export default textRef;
