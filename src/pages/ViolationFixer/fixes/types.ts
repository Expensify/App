import type {ViolationFix} from '@pages/ViolationFixer/getViolationFixes';
import type {ViolationFixerDraft} from '@pages/ViolationFixer/useSaveViolationFixerDraft';
import type {ViolationFixerCardData} from '@pages/ViolationFixer/useViolationFixerCardData';

/** What every fix row on a violation fixer card receives */
type ViolationFixProps = {
    fix: ViolationFix;
    data: ViolationFixerCardData;

    /** The card's unsaved edits */
    draft: ViolationFixerDraft;

    /** Merges an edit into the card's draft */
    onDraftChange: (changes: Partial<ViolationFixerDraft>) => void;
};

export default ViolationFixProps;
