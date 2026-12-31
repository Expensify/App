import type {WebElement} from '@src/types/utils/PlatformTypes';

import type {ComponentRef, RefObject} from 'react';
import type {HostInstance, View} from 'react-native';

type AccessibilityFocusTarget = HostInstance & RefObject<WebElement<HTMLElement | SVGElement> | null>;

/** An input's focus target, or a view itself, such as a button the caller holds a ref to */
type MoveAccessibilityFocus = (target?: AccessibilityFocusTarget | ComponentRef<typeof View> | null) => void;

export type {AccessibilityFocusTarget};
export default MoveAccessibilityFocus;
