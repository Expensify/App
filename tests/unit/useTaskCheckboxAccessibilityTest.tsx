import {renderHook} from '@testing-library/react-native';

import FSClassView from '@components/FSClassView';

import useTaskCheckboxAccessibility from '@hooks/useTaskCheckboxAccessibility';

import CONST from '@src/CONST';

import type {ReactNode} from 'react';

import React from 'react';

// The tests check the web, where FullStory records accessibility labels; Jest resolves the native file otherwise
jest.mock('@libs/Fullstory/canRecordAccessibilityLabels', () => () => true);
jest.mock('@hooks/useLocalize', () => () => ({translate: jest.fn((path: string) => path)}));
jest.mock('@hooks/useAccessibilityAnnouncement', () => jest.fn());

let mockIsScreenReaderActive = false;
jest.mock('@libs/Accessibility', () => ({
    // eslint-disable-next-line @typescript-eslint/naming-convention -- __esModule is the interop flag Jest's module mocks need
    __esModule: true,
    default: {useScreenReaderStatus: () => mockIsScreenReaderActive},
}));

let mockShouldBreakGrouping = false;
jest.mock('@libs/shouldBreakAccessibilityGrouping', () => () => mockShouldBreakGrouping);

const TITLE = 'Pay the clinic invoice';

function MaskedChat({children}: {children: ReactNode}) {
    return <FSClassView forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>{children}</FSClassView>;
}

describe('useTaskCheckboxAccessibility', () => {
    afterEach(() => {
        mockIsScreenReaderActive = false;
        mockShouldBreakGrouping = false;
    });

    it('names an unmasked task after its title', () => {
        // Given a task outside any masked chat
        // When the labels are built
        const {result} = renderHook(() => useTaskCheckboxAccessibility(false, TITLE));

        // Then the card, the title and the checkbox all include the title
        expect(result.current.taskAccessibilityLabel).toBe(`task.task: ${TITLE}`);
        expect(result.current.taskCheckboxAccessibilityLabel).toBe(`task.task: ${TITLE}`);
    });

    it('moves the title to the checkbox hint of an unmasked task when VoiceOver splits the targets', () => {
        // Given a task outside any masked chat on iOS with VoiceOver on, where the checkbox and the title are separate targets
        mockIsScreenReaderActive = true;
        mockShouldBreakGrouping = true;

        // When the labels are built
        const {result} = renderHook(() => useTaskCheckboxAccessibility(false, TITLE));

        // Then the title pressable keeps the title in its label and the checkbox gets it as a hint
        expect(result.current.taskAccessibilityLabel).toBe(`task.task: ${TITLE}`);
        expect(result.current.taskCheckboxAccessibilityLabel).toBe('task.task');
        expect(result.current.taskCheckboxAccessibilityHint).toBe(TITLE);
    });

    it('leaves the card and the title of a masked task unlabeled so they are named from their content', () => {
        // Given a task in a masked chat, whose title FullStory would record if it went into a label
        // When the labels are built
        const {result} = renderHook(() => useTaskCheckboxAccessibility(false, TITLE), {wrapper: MaskedChat});

        // Then the card and the title have no label, so screen readers read their (masked) content and tell tasks apart,
        // while the checkbox, which only shows a check mark, keeps a generic label
        expect(result.current.taskAccessibilityLabel).toBe('');
        expect(result.current.taskCheckboxAccessibilityLabel).toBe('task.task');
    });

    it('keeps the title out of the checkbox hint of a masked task when VoiceOver splits the targets', () => {
        // Given a task in a masked chat on iOS with VoiceOver on, where the checkbox and the title are separate targets
        mockIsScreenReaderActive = true;
        mockShouldBreakGrouping = true;

        // When the labels are built
        const {result} = renderHook(() => useTaskCheckboxAccessibility(false, TITLE), {wrapper: MaskedChat});

        // Then the title pressable is named from its content and the checkbox carries neither the title nor a hint
        expect(result.current.taskAccessibilityLabel).toBe('');
        expect(result.current.taskCheckboxAccessibilityLabel).toBe('task.task');
        expect(result.current.taskCheckboxAccessibilityHint).toBeUndefined();
    });
    it('describes the checkbox of a masked task by its title, and an unmasked one by nothing', () => {
        // Given a masked and an unmasked task on the web, where a masked title stays out of the checkbox's label
        // When the labels are built
        const {result: masked} = renderHook(() => useTaskCheckboxAccessibility(false, TITLE), {wrapper: MaskedChat});
        const {result: unmasked} = renderHook(() => useTaskCheckboxAccessibility(false, TITLE));

        // Then the masked checkbox points at the title's ID, so screen readers can tell tasks apart without the title being
        // recorded, while the unmasked one already has the title in its label
        expect(masked.current.taskCheckboxAccessibilityDescribedBy).toBe(masked.current.taskTitleNativeID);
        expect(masked.current.taskTitleNativeID).toEqual(expect.any(String));
        expect(unmasked.current.taskCheckboxAccessibilityDescribedBy).toBeUndefined();
    });
});
