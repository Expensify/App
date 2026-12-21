import type {ViolationFix} from '@pages/ViolationFixer/getViolationFixes';
import type {ViolationFixerDraft} from '@pages/ViolationFixer/useSaveViolationFixerDraft';
import type {ViolationFixerCardData} from '@pages/ViolationFixer/useViolationFixerCardData';

import type {ComponentRef} from 'react';
import type {View} from 'react-native';

/** What every fix row on a violation fixer card receives */
type ViolationFixProps = {
    fix: ViolationFix;
    data: ViolationFixerCardData;

    /** The card's unsaved edits */
    draft: ViolationFixerDraft;

    /** Merges an edit into the card's draft */
    onDraftChange: (changes: Partial<ViolationFixerDraft>) => void;

    /** Called with the view around a text field when the field gains focus, so the screen can scroll it above the keyboard */
    onInputFocus: (inputContainer: ComponentRef<typeof View> | null) => void;
};

export default ViolationFixProps;
