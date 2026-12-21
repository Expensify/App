import type {ComponentRef, RefObject} from 'react';
import type {View} from 'react-native';

type ResetButtonHoverState = (addButtonRef: RefObject<ComponentRef<typeof View> | null>) => void;
type IsElementHovered = (ref: RefObject<ComponentRef<typeof View> | null>) => boolean;

export type {IsElementHovered, ResetButtonHoverState};
