import {makeMutable} from 'react-native-reanimated';

import type UseCollapseComposerBehindKeyboard from './types';

/** mWeb keeps the composer above the keyboard for now, see index.native.ts. */
const composerTags = makeMutable<number[]>([]);

/** Inputs have native tags only on native */
function getComposerTags(): number[] {
    return [];
}

const useCollapseComposerBehindKeyboard: UseCollapseComposerBehindKeyboard = () => ({collapseStyle: undefined, storeFooterHeight: undefined, isCollapsed: false});

export default useCollapseComposerBehindKeyboard;
export {composerTags, getComposerTags};
