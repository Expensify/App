import type {HostInstance} from 'react-native';

type KeyDownEventTarget = EventTarget | HostInstance | number;

type ToolbarKeyModifiers = {
    altKey?: boolean;
    ctrlKey?: boolean;
    metaKey?: boolean;
    shiftKey?: boolean;
};

type ToolbarKeyDownEvent = ToolbarKeyModifiers & {
    key?: string;
    nativeEvent?: ToolbarKeyModifiers & {key?: string};
    currentTarget?: KeyDownEventTarget | null;
    preventDefault: () => void;
};

type MoveFocusWithArrowKey = (event: ToolbarKeyDownEvent) => void;

type GetAdjacentHorizontalIndex = (currentIndex: number, key: string, lastIndex: number) => number;

type ToolbarButtonSelector = string;

export type {GetAdjacentHorizontalIndex, KeyDownEventTarget, MoveFocusWithArrowKey, ToolbarButtonSelector, ToolbarKeyDownEvent};
