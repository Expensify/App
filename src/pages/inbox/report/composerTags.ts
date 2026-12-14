/**
 * The native tags of the report composers. A keyboard event names the input the keyboard opens for only by its native
 * tag, so this is how code on either thread tells that the keyboard opened for a composer rather than for another input,
 * like an expense's inline amount.
 */
import type {ComposerRef} from '@components/Composer/types';

import ReportActionComposeFocusManager from '@libs/ReportActionComposeFocusManager';

// Nothing but findNodeHandle gives an input's native tag, which is all that the keyboard's events carry
// eslint-disable-next-line no-restricted-imports
import findNodeHandle from '@src/utils/findNodeHandle';

import type {ComponentRef} from 'react';
import type {TextInput} from 'react-native';

import {makeMutable} from 'react-native-reanimated';

/** The tags last shared with the UI thread, which can't reach the composers' refs */
const syncedComposerTags = makeMutable<number[]>([]);

function getComposerTag(composer: ComposerRef | ComponentRef<typeof TextInput> | null): number | null {
    return findNodeHandle(composer && 'measure' in composer ? composer : null);
}

function getComposerTags(): number[] {
    return [getComposerTag(ReportActionComposeFocusManager.composerRef.current), getComposerTag(ReportActionComposeFocusManager.sidePanelComposerRef.current)].filter(
        (tag): tag is number => tag !== null,
    );
}

/** Shares the composers' tags with the UI thread. A composer can mount or change at any time, so this is called whenever that may have happened. */
function syncComposerTags() {
    syncedComposerTags.set(getComposerTags());
}

/** Tells whether the tag is a report composer's. It reads the composers as they are now, which only the JS thread can do. */
function isComposerTag(tag: number): boolean {
    return getComposerTags().includes(tag);
}

/** Tells the same on the UI thread, which only knows the tags last shared by `syncComposerTags` */
function isSyncedComposerTag(tag: number): boolean {
    'worklet';

    return syncedComposerTags.get().includes(tag);
}

export {getComposerTag, syncComposerTags, isComposerTag, isSyncedComposerTag};
