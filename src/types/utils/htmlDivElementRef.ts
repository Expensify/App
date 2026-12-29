import type {ComponentRef} from 'react';
import type {View} from 'react-native';

// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- React.RefObject is invariant, so narrowing a shared native/web ref union to one element ref cannot be proven statically and stays isolated in this boundary helper.
const htmlDivElementRef = (ref: React.RefObject<ComponentRef<typeof View> | HTMLDivElement | null>) => ref as React.RefObject<HTMLDivElement | null>;

export default htmlDivElementRef;
