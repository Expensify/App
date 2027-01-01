/**
 * Only native names an input by a tag, see index.native.ts. The web has no tags, so no input is ever told apart by one.
 */
import type {ComposerRef} from '@components/Composer/types';

import type {ComponentRef} from 'react';
import type {TextInput} from 'react-native';

// The signatures match the native ones so callers typecheck the same way, but the web never reads the arguments
/* eslint-disable @typescript-eslint/no-unused-vars */
function getComposerTag(composer: ComposerRef | ComponentRef<typeof TextInput> | null): number | null {
    return null;
}

function syncComposerTags() {}

function isComposerTag(tag: number): boolean {
    return false;
}

function isSyncedComposerTag(tag: number): boolean {
    return false;
}
/* eslint-enable @typescript-eslint/no-unused-vars */

export {getComposerTag, syncComposerTags, isComposerTag, isSyncedComposerTag};
