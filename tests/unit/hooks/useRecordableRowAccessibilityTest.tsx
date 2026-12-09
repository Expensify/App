import {renderHook} from '@testing-library/react-native';

import FSClassView from '@components/FSClassView';

import useRecordableRowAccessibility from '@hooks/useRecordableRowAccessibility';

import CONST from '@src/CONST';

import type {ReactNode} from 'react';

import React from 'react';

const LABEL = 'Phone number, +1 555 0100';
const REVIEW_REQUIRED = 'Your review is required';
const ERROR = 'Enter a valid phone number';
const CONTEXT_MENU_HINT = 'Long press for more options';

function InMaskedFSClassView({children}: {children: ReactNode}) {
    return <FSClassView forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>{children}</FSClassView>;
}

describe('useRecordableRowAccessibility', () => {
    it('reads the announcements after the label of an unmasked row', () => {
        // Given an unmasked row that needs review and shows an error
        // When the hook builds its accessibility props
        const {result} = renderHook(() => useRecordableRowAccessibility({label: LABEL, announcements: [REVIEW_REQUIRED], shownAnnouncements: [ERROR], contextMenuHint: CONTEXT_MENU_HINT}));

        // Then the label carries the values and the announcements, since nothing in it is recorded masked, and the context
        // menu hint stays the hint on native
        expect(result.current.accessibilityLabel).toBe(`${LABEL}. ${REVIEW_REQUIRED}. ${ERROR}`);
        expect(result.current.accessibilityHint).toBe(CONTEXT_MENU_HINT);
        expect(result.current.accessibilityDescribedBy).toBeUndefined();
        expect(result.current.description).toBeUndefined();
    });

    it('moves the announcements of a masked row out of its label', () => {
        // Given a masked row that needs review, shows an error and has a context menu
        // When the hook builds its accessibility props
        const {result} = renderHook(() =>
            useRecordableRowAccessibility({
                label: LABEL,
                announcements: [REVIEW_REQUIRED],
                shownAnnouncements: [ERROR],
                contextMenuHint: CONTEXT_MENU_HINT,
                fsClass: CONST.FULLSTORY.CLASS.MASK,
            }),
        );

        // Then the label is empty, since FullStory records it as is, so the row is named from its masked content. The review and
        // the context menu hint become the hint on native and a description on the web, and the error, which the row already
        // shows, isn't repeated
        const description = `${REVIEW_REQUIRED}. ${CONTEXT_MENU_HINT}`;
        expect(result.current.accessibilityLabel).toBe('');
        expect(result.current.accessibilityHint).toBe(description);
        expect(result.current.description).toBe(description);
        expect(result.current.accessibilityDescribedBy).toBe(result.current.descriptionID);
    });

    it('masks a row inside a masked FSClassView', () => {
        // Given a row with no class of its own, inside a masked FSClassView
        // When the hook builds its accessibility props
        const {result} = renderHook(() => useRecordableRowAccessibility({label: LABEL, announcements: [REVIEW_REQUIRED]}), {wrapper: InMaskedFSClassView});

        // Then the row takes the class of the view, so its values stay out of the label
        expect(result.current.accessibilityLabel).toBe('');
        expect(result.current.accessibilityHint).toBe(REVIEW_REQUIRED);
    });

    it('adds no description to a masked row with nothing to announce', () => {
        // Given a masked row with no announcements and no context menu
        // When the hook builds its accessibility props
        const {result} = renderHook(() => useRecordableRowAccessibility({label: LABEL, announcements: [], fsClass: CONST.FULLSTORY.CLASS.MASK}));

        // Then there is no hint or description, so the row doesn't point at hidden text that isn't rendered
        expect(result.current.accessibilityLabel).toBe('');
        expect(result.current.accessibilityHint).toBeUndefined();
        expect(result.current.description).toBeUndefined();
        expect(result.current.accessibilityDescribedBy).toBeUndefined();
    });
});
