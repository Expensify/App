/**
 * Accessibility props for a row whose label is built from the values it shows. FullStory records labels as they are, so a masked
 * row gets no label and screen readers name it from its content, which stays masked and already reads the shown announcements.
 * The other announcements and the context menu hint aren't part of that content, so they become the hint on native, and on the
 * web, which has no hint, a description: the row renders `description` and `descriptionID` with `HiddenAccessibilityDescription`.
 */
import getContextMenuAccessibilityProps from '@components/utils/getContextMenuAccessibilityProps';

import type {FSClass} from '@libs/Fullstory/types';

import {useId} from 'react';

import useIsFSMasked from './useIsFSMasked';

type RecordableRowAccessibilityParams = {
    /** The row's name, built from the values it shows */
    label: string;

    /** Facts about the row that it only shows as icons, like "Your review is required", read after its name */
    announcements: string[];

    /** Facts the row also shows as text, like an error, read after the other announcements */
    shownAnnouncements?: string[];

    contextMenuHint?: string;

    fsClass?: FSClass;
};

/** Builds a row's accessibility label, hint and description, keeping its values out of them when the row is masked */
function useRecordableRowAccessibility({label, announcements, shownAnnouncements = [], contextMenuHint, fsClass}: RecordableRowAccessibilityParams) {
    const isMasked = useIsFSMasked(fsClass);
    const descriptionID = useId();

    if (!isMasked) {
        const {accessibilityLabel, accessibilityHint} = getContextMenuAccessibilityProps({
            accessibilityLabel: [label, ...announcements, ...shownAnnouncements].filter(Boolean).join('. '),
            contextMenuHint,
        });
        return {accessibilityLabel, accessibilityHint, accessibilityDescribedBy: undefined, description: undefined, descriptionID};
    }

    const description = [...announcements, contextMenuHint].filter(Boolean).join('. ') || undefined;
    return {
        accessibilityLabel: '',
        accessibilityHint: description,
        accessibilityDescribedBy: description ? descriptionID : undefined,
        description,
        descriptionID,
    };
}

export default useRecordableRowAccessibility;
