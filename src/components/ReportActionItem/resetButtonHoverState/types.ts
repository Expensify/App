import type {ComponentRef, RefObject} from 'react';
import type {View} from 'react-native';

type ResetButtonHoverState = (addButtonRef: RefObject<ComponentRef<typeof View> | null>) => void;

export default ResetButtonHoverState;
