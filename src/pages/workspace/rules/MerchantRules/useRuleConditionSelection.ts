import useInitialSelection from '@hooks/useInitialSelection';

import {useState} from 'react';

type RuleConditionSelection = {
    /** The values currently ticked */
    selectedValues: string[];

    /** The values ticked when the page opened, which the list keeps pinned to the top */
    initialSelectedValues: string[];

    /** Adds a value to the selection, or removes it when it is already selected */
    toggleValue: (value: string) => void;

    /** Adds every value passed to the selection, or removes them all when they are already selected */
    toggleAll: (visibleValues: string[]) => void;
};

/**
 * The selection a rule's condition pickers hold, which is the same for every field a rule can match on.
 *
 * `toggleAll` takes the values rather than reading them, because the pickers apply it to what the search has
 * left visible rather than to the whole list.
 *
 * `resolveValue` is for a field whose values can be renamed while the picker is open, such as a tax rate. The
 * selection is read through it on every render, so a renamed value stays selected on the row it now belongs to
 * rather than leaving a stale row selected beside a cleared one for the same thing.
 */
function useRuleConditionSelection(draftValues: string[], resolveValue?: (value: string) => string, isSingleSelection = false): RuleConditionSelection {
    const resolve = resolveValue ?? ((value: string) => value);
    const [storedValues, setStoredValues] = useState<string[]>(draftValues);

    const selectedValues = Array.from(new Set(storedValues.map(resolve)));
    const initialStoredValues = useInitialSelection(draftValues, {resetOnFocus: true});
    const initialSelectedValues = Array.from(new Set(initialStoredValues.map(resolve)));

    const toggleValue = (value: string) => {
        if (isSingleSelection) {
            setStoredValues([value]);
            return;
        }
        setStoredValues((previous) => (previous.some((stored) => resolve(stored) === value) ? previous.filter((stored) => resolve(stored) !== value) : [...previous, value]));
    };

    const toggleAll = (visibleValues: string[]) => {
        const areAllSelected = visibleValues.length > 0 && visibleValues.every((value) => selectedValues.includes(value));

        if (areAllSelected) {
            const visibleSet = new Set(visibleValues);
            setStoredValues((previous) => previous.filter((stored) => !visibleSet.has(resolve(stored))));
            return;
        }

        setStoredValues((previous) => [...previous, ...visibleValues]);
    };

    return {selectedValues, initialSelectedValues, toggleValue, toggleAll};
}

export default useRuleConditionSelection;
