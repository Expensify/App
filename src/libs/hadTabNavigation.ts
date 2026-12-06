import {isTextFieldElement} from './RangeInputUtils';

/** True when the user is keyboard-navigating; false when typing or using a mouse. Only Tab sets true; printable/typing keys clear it. */
let hadTabNavigation = false;
let teardown: (() => void) | null = null;

function markHadTabNavigation(): void {
    hadTabNavigation = true;
}

function setup(): void {
    if (teardown || typeof document === 'undefined') {
        return;
    }

    const keydownHandler = (e: KeyboardEvent) => {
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
        const target = e.target as HTMLElement | null;
        // A slider takes no text, so a typing key on one is a modality switch like anywhere outside a text field.
        const isInEditable = !!target && (isTextFieldElement(target) || target.isContentEditable);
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
}

function teardownHadTabNavigation(): void {
    teardown?.();
}

function getHadTabNavigation(): boolean {
    return hadTabNavigation;
}

function resetForTests(): void {
    hadTabNavigation = false;
}

export default getHadTabNavigation;
export {markHadTabNavigation, teardownHadTabNavigation, resetForTests, setup as setupHadTabNavigation};
