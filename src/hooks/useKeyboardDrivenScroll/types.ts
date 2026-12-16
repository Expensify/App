import type {ComponentRef} from 'react';
// eslint-disable-next-line no-restricted-imports -- type only
import type {ScrollView} from 'react-native';
import type {AnimatedRef} from 'react-native-reanimated';

type KeyboardScrollable = ComponentRef<typeof ScrollView>;

type ScrollWithKeyboardOptions = {
    /** By default, a drag since the input got focus cancels the call, as the user scrolled away from it. Pass true for calls that aren't a reaction to a focus, e.g. the keyboard reopening for an input that kept it. */
    shouldIgnoreEarlierDrag?: boolean;

    /** For calls made on every keystroke: only the first call after a drag scrolls, the others leave the content where it is. */
    shouldScrollOnlyAfterDrag?: boolean;

    /** Native only. Scrolls only when the content's end can be shown with the offset still in view, i.e. to the end. In a shorter window it leaves the content to Android's own scroll to the caret. */
    shouldScrollOnlyIfEndFits?: boolean;
};

/**
 * For a focused input only, and offsets past the end stop at the end. On native it follows the keyboard and re-applies
 * the offset for 2 s or until focus moves. On web it scrolls once the keyboard has opened, as there are no keyboard frames.
 */
type ScrollWithKeyboard = (offset: number, options?: ScrollWithKeyboardOptions) => void;

type UseKeyboardDrivenScroll = (scrollableRef: AnimatedRef<KeyboardScrollable>) => ScrollWithKeyboard;

export type {KeyboardScrollable, ScrollWithKeyboard, ScrollWithKeyboardOptions, UseKeyboardDrivenScroll};
