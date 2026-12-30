/** Types for scrolling the agent Profile page so the AI prompt and Save show above the keyboard. */
import type {ScrollWithKeyboard, ScrollWithKeyboardOptions} from '@hooks/useKeyboardDrivenScroll/types';

import type {ComponentRef} from 'react';
import type {View} from 'react-native';

type ScrollAgentPromptOptions = ScrollWithKeyboardOptions & {
    /** A scroll that is not a reaction to the prompt's focus, e.g. the prompt grew or the user typed after a drag. */
    isRepeatScroll?: boolean;
};

type ScrollAgentPromptIntoView = (
    scrollWithKeyboard: ScrollWithKeyboard,
    promptWrapper: ComponentRef<typeof View> | null,
    contentView: ComponentRef<typeof View> | null | undefined,
    options?: ScrollAgentPromptOptions,
) => void;

export type {ScrollAgentPromptIntoView, ScrollAgentPromptOptions};
