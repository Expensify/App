import type {WebKeyboardEvent} from '@src/types/utils/PlatformTypes';

type KeyDownPressCallback = (event: WebKeyboardEvent) => void;

type AddKeyDownPressListener = (callbackFunction: KeyDownPressCallback) => void;
type RemoveKeyDownPressListener = (callbackFunction: KeyDownPressCallback) => void;

export type {AddKeyDownPressListener, RemoveKeyDownPressListener};
