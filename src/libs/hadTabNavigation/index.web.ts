import {isTextFieldElement} from '@libs/FormElementUtils';
import isHTMLElement from '@libs/isHTMLElement';

import type {WebKeyboardEvent} from '@src/types/utils/PlatformTypes';

import type {GetHadTabNavigation, MarkHadTabNavigation, ResetForTests, SetupHadTabNavigation, TeardownHadTabNavigation} from './types';

/** True when the user is keyboard-navigating; false when typing or using a mouse. Only Tab sets true; printable/typing keys clear it. */
let hadTabNavigation = false;
let teardown: (() => void) | null = null;

const markHadTabNavigation: MarkHadTabNavigation = () => {
    hadTabNavigation = true;
};

const setupHadTabNavigation: SetupHadTabNavigation = () => {
    if (teardown || typeof document === 'undefined') {
        return;
    }

    const keydownHandler = (e: WebKeyboardEvent) => {
        // Autofill/password-manager synthetic events can omit `key` — guard before .length access.
        if (typeof e.key !== 'string') {
            return;
        }
        if (e.key === 'Tab') {
            markHadTabNavigation();
            return;
        }
        // Cmd/Ctrl/Alt shortcuts preserve modality; AltGraph is excluded because it produces printable chars on international layouts.
        const isAltGraph = typeof e.getModifierState === 'function' && e.getModifierState('AltGraph');
        if (!isAltGraph && (e.ctrlKey || e.metaKey || e.altKey)) {
            return;
        }
        const isTypingKey = (e.key.length === 1 && e.key !== ' ') || e.key === 'Backspace' || e.key === 'Delete';
        if (!isTypingKey) {
            return;
        }
        // Typing inside an editable field is data entry, not a modality switch — preserves ring focus through form-submit Enter onto the next screen. Mouse-arrived users are already false via mousedown/pointerdown.
        const target = e.target;
        const isInEditable = isHTMLElement(target) && (isTextFieldElement(target) || target.isContentEditable);
        if (isInEditable) {
            return;
        }
        hadTabNavigation = false;
    };
    // pointerdown covers pen/touch; mousedown is the legacy fallback.
    const pointerActivationHandler = () => {
        hadTabNavigation = false;
    };

    document.addEventListener('keydown', keydownHandler, true);
    document.addEventListener('pointerdown', pointerActivationHandler, true);
    document.addEventListener('mousedown', pointerActivationHandler, true);

    teardown = () => {
        document.removeEventListener('keydown', keydownHandler, true);
        document.removeEventListener('pointerdown', pointerActivationHandler, true);
        document.removeEventListener('mousedown', pointerActivationHandler, true);
        teardown = null;
    };
};

const teardownHadTabNavigation: TeardownHadTabNavigation = () => {
    teardown?.();
};

const getHadTabNavigation: GetHadTabNavigation = () => hadTabNavigation;

const resetForTests: ResetForTests = () => {
    hadTabNavigation = false;
};

export default getHadTabNavigation;
export {markHadTabNavigation, teardownHadTabNavigation, resetForTests, setupHadTabNavigation};
