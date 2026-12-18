// Covers the editable Markdown buffer separately from the table's plain-text preview.
import {act, fireEvent, render, screen} from '@testing-library/react-native';

import EditingCellProvider, {useEditingCellActions} from '@components/EditableCell/EditingCellContext';
import type useInlineEditState from '@components/EditableCell/useInlineEditState';
import MerchantOrDescriptionCell from '@components/TransactionItemRow/DataCells/MerchantCell';

import useKeyboardShortcut from '@hooks/useKeyboardShortcut';

import {moveSelectionToEnd, scrollToBottom} from '@libs/InputUtils';

import type {TextInputProps} from 'react-native';

import React, {useEffect} from 'react';

type MockNativeComponents = {
    TouchableOpacity: React.ComponentType<{accessibilityRole: string; onPress: () => void; children: React.ReactNode}>;
    TextInput: React.ComponentType<TextInputProps>;
    Text: React.ComponentType<{children: string}>;
};

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useKeyboardShortcut', () => jest.fn());
jest.mock('@libs/InputUtils', () => ({moveSelectionToEnd: jest.fn(), scrollToBottom: jest.fn()}));
jest.mock('@components/EditableCell', () => {
    const {TouchableOpacity} = jest.requireActual<MockNativeComponents>('react-native');
    return {
        useInlineEditState: jest.requireActual<{default: typeof useInlineEditState}>('@components/EditableCell/useInlineEditState').default,
        EditableCell: ({isEditing, editContent, onStartEditing, children}: {isEditing: boolean; editContent: React.ReactNode; onStartEditing: () => void; children: React.ReactNode}) =>
            isEditing ? (
                editContent
            ) : (
                <TouchableOpacity
                    accessibilityRole="button"
                    onPress={onStartEditing}
                >
                    {children}
                </TouchableOpacity>
            ),
    };
});
jest.mock('@components/TextInput', () => {
    const {TextInput} = jest.requireActual<MockNativeComponents>('react-native');
    return (props: TextInputProps) => <TextInput {...props} />;
});
jest.mock('@components/TextWithTooltip', () => {
    const {Text} = jest.requireActual<MockNativeComponents>('react-native');
    return ({text}: {text: string}) => <Text>{text}</Text>;
});

const description = 'Client dinner with <strong>Acme Corp</strong><br />Attendees: John, Sarah';
const markdown = 'Client dinner with *Acme Corp*\nAttendees: John, Sarah';
const preview = 'Client dinner with Acme Corp Attendees: John, Sarah';
function FocusPreservationProbe({onReady}: {onReady: (getShouldPreserveEditorFocus: () => boolean) => void}) {
    const {getShouldPreserveEditorFocus} = useEditingCellActions();
    useEffect(() => {
        onReady(getShouldPreserveEditorFocus);
    }, [getShouldPreserveEditorFocus, onReady]);
    return null;
}

function FocusPreservationFixture({
    canEdit = true,
    isDescription = true,
    shouldShowCell = true,
    onReady,
}: {
    canEdit?: boolean;
    isDescription?: boolean;
    shouldShowCell?: boolean;
    onReady: (getShouldPreserveEditorFocus: () => boolean) => void;
}) {
    return (
        <EditingCellProvider>
            <FocusPreservationProbe onReady={onReady} />
            {shouldShowCell && (
                <MerchantOrDescriptionCell
                    merchantOrDescription="Cafe"
                    shouldShowTooltip={false}
                    isDescription={isDescription}
                    canEdit={canEdit}
                />
            )}
        </EditingCellProvider>
    );
}

describe('MerchantOrDescriptionCell', () => {
    it('preserves the next Description editor when the previous save finishes later', async () => {
        // Given two Description cells sharing focus preservation and a changed first cell with a pending save
        let finishSave: () => void = () => {};
        const pendingSave = new Promise<void>((resolve) => {
            finishSave = resolve;
        });
        const onSave = jest.fn(() => pendingSave);
        const captureGetter = jest.fn((getter: () => boolean) => getter);
        render(
            <EditingCellProvider>
                <FocusPreservationProbe onReady={captureGetter} />
                <MerchantOrDescriptionCell
                    merchantOrDescription="Row A"
                    shouldShowTooltip={false}
                    isDescription
                    canEdit
                    onSave={onSave}
                />
                <MerchantOrDescriptionCell
                    merchantOrDescription="Row B"
                    shouldShowTooltip={false}
                    isDescription
                    canEdit
                />
            </EditingCellProvider>,
        );
        const getShouldPreserveEditorFocus = captureGetter.mock.lastCall?.[0];
        fireEvent.press(screen.getByText('Row A'));
        const firstInput = screen.getByLabelText('common.description');
        fireEvent.changeText(firstInput, 'Changed Row A');

        // When the same press blurs A and opens B, then A's asynchronous save finishes in a later commit
        // eslint-disable-next-line testing-library/no-unnecessary-act -- Batch both events like one pencil press, so A's cleanup and B's setup share a commit.
        act(() => {
            fireEvent(firstInput, 'blur');
            fireEvent.press(screen.getByText('Row B'));
        });
        expect(onSave).toHaveBeenCalledWith('Changed Row A');
        expect(screen.getAllByLabelText('common.description')).toHaveLength(2);
        expect(getShouldPreserveEditorFocus?.()).toBe(true);
        await act(async () => {
            finishSave();
            await pendingSave;
        });

        // Then A closes without clearing B's preservation, which ends only when B closes
        expect(screen.getByText('Row A')).toBeTruthy();
        const secondInput = screen.getByLabelText('common.description');
        expect(secondInput.props.value).toBe('Row B');
        expect(getShouldPreserveEditorFocus?.()).toBe(true);
        fireEvent(secondInput, 'blur');
        expect(getShouldPreserveEditorFocus?.()).toBe(false);
    });

    it.each(['blur', 'submit', 'escape', 'permission revoked', 'unmount'])('clears Description focus preservation after %s', (exit) => {
        // Given a Description whose edit mode expands the row
        const captureGetter = jest.fn((getter: () => boolean) => getter);
        const {rerender} = render(<FocusPreservationFixture onReady={captureGetter} />, {createNodeMock: () => ({blur: jest.fn()})});
        const getShouldPreserveEditorFocus = captureGetter.mock.lastCall?.[0];
        expect(getShouldPreserveEditorFocus?.()).toBe(false);
        fireEvent.press(screen.getByText('Cafe'));
        expect(getShouldPreserveEditorFocus?.()).toBe(true);

        // When editing ends, including paths that do not blur the input
        if (exit === 'blur') {
            fireEvent(screen.getByLabelText('common.description'), 'blur');
        } else if (exit === 'submit') {
            fireEvent(screen.getByLabelText('common.description'), 'submitEditing');
        } else if (exit === 'escape') {
            const escapeHandler = jest.mocked(useKeyboardShortcut).mock.lastCall?.[1];
            act(() => escapeHandler?.());
        } else if (exit === 'permission revoked') {
            rerender(
                <FocusPreservationFixture
                    canEdit={false}
                    onReady={captureGetter}
                />,
            );
        } else {
            rerender(
                <FocusPreservationFixture
                    shouldShowCell={false}
                    onReady={captureGetter}
                />,
            );
        }

        // Then other cells regain normal mouse-down blur behavior
        expect(getShouldPreserveEditorFocus?.()).toBe(false);
    });

    it('does not preserve focus for a single-line Merchant editor', () => {
        // Given a Merchant using the same cell implementation as Description
        const captureGetter = jest.fn((getter: () => boolean) => getter);
        render(
            <FocusPreservationFixture
                isDescription={false}
                onReady={captureGetter}
            />,
        );

        // When editing Merchant rather than Description
        fireEvent.press(screen.getByText('Cafe'));

        // Then sibling pencils do not defer the normal focus change
        expect(screen.getByLabelText('common.merchant')).toBeTruthy();
        expect(captureGetter.mock.lastCall?.[0]()).toBe(false);
    });

    it('positions the caret only on the first focus of each editing session', () => {
        // Given an editor with a native input ref and deferred focus positioning
        const requestFrame = jest.spyOn(global, 'requestAnimationFrame').mockImplementation(() => 0);
        jest.mocked(moveSelectionToEnd).mockClear();
        jest.mocked(scrollToBottom).mockClear();
        render(
            <MerchantOrDescriptionCell
                merchantOrDescription={description}
                shouldShowTooltip={false}
                isDescription
                canEdit
            />,
            {createNodeMock: () => ({blur: jest.fn(), isFocused: jest.fn()})},
        );

        // When opening focus is followed by the synthetic focus that HTML paste dispatches
        fireEvent.press(screen.getByText(preview));
        const input = screen.getByLabelText('common.description');
        fireEvent(input, 'focus');
        fireEvent.changeText(input, `Pasted text\n${markdown}`);
        fireEvent(input, 'focus');
        expect(requestFrame).toHaveBeenCalledTimes(1);
        act(() => requestFrame.mock.calls[0]?.[0](0));
        fireEvent(input, 'focus');

        // Then paste does not reposition the caret, but reopening initializes it again
        expect(moveSelectionToEnd).toHaveBeenCalledTimes(1);
        expect(scrollToBottom).toHaveBeenCalledTimes(1);
        fireEvent(input, 'blur');
        fireEvent.press(screen.getByText(preview));
        fireEvent(screen.getByLabelText('common.description'), 'focus');
        expect(requestFrame).toHaveBeenCalledTimes(2);
        act(() => requestFrame.mock.calls[1]?.[0](0));
        expect(moveSelectionToEnd).toHaveBeenCalledTimes(2);
        expect(scrollToBottom).toHaveBeenCalledTimes(2);
        requestFrame.mockRestore();
    });

    it.each([`${markdown}\n`, `  ${markdown}  `, markdown.replace('dinner', 'din\u200Bner')])(
        'does not save a description changed only by removable whitespace or invisible characters: %j',
        (value) => {
            // Given a formatted multiline description
            const onSave = jest.fn();
            render(
                <MerchantOrDescriptionCell
                    merchantOrDescription={description}
                    shouldShowTooltip={false}
                    isDescription
                    canEdit
                    onSave={onSave}
                />,
            );

            // When the draft only differs in characters removed by persistence cleanup
            fireEvent.press(screen.getByText(preview));
            fireEvent.changeText(screen.getByLabelText('common.description'), value);
            fireEvent(screen.getByLabelText('common.description'), 'blur');

            // Then no redundant update is sent
            expect(onSave).not.toHaveBeenCalled();
            expect(screen.getByText(preview)).toBeTruthy();
        },
    );

    it('cleans a changed description without removing internal line breaks or Markdown', () => {
        // Given a formatted multiline description
        const onSave = jest.fn();
        render(
            <MerchantOrDescriptionCell
                merchantOrDescription={description}
                shouldShowTooltip={false}
                isDescription
                canEdit
                onSave={onSave}
            />,
        );

        // When a real edit includes surrounding whitespace and invisible characters
        fireEvent.press(screen.getByText(preview));
        fireEvent.changeText(screen.getByLabelText('common.description'), ` \u200B${markdown}!\n `);
        fireEvent(screen.getByLabelText('common.description'), 'blur');

        // Then saving uses the cleaned value and retains meaningful formatting
        expect(onSave).toHaveBeenCalledTimes(1);
        expect(onSave).toHaveBeenCalledWith(`${markdown}!`);
    });

    it('edits and saves Markdown with line breaks while displaying plain text', () => {
        // Given a formatted, multiline description in a collapsed table cell
        const onSave = jest.fn();
        render(
            <MerchantOrDescriptionCell
                merchantOrDescription={description}
                shouldShowTooltip={false}
                isDescription
                canEdit
                onSave={onSave}
            />,
        );
        expect(screen.getByText(preview)).toBeTruthy();

        // When the user opens it, appends punctuation and submits
        fireEvent.press(screen.getByText(preview));
        const input = screen.getByLabelText('common.description');
        expect(input.props.value).toBe(markdown);
        fireEvent.changeText(input, `${markdown}!`);
        fireEvent(input, 'submitEditing');

        // Then saving keeps both the formatting markers and the newline
        expect(onSave).toHaveBeenCalledTimes(1);
        expect(onSave).toHaveBeenCalledWith(`${markdown}!`);
        expect(screen.getByText(preview)).toBeTruthy();
    });

    it('does not save an unchanged description on blur', () => {
        // Given a description whose display text differs from its Markdown
        const onSave = jest.fn();
        render(
            <MerchantOrDescriptionCell
                merchantOrDescription={description}
                shouldShowTooltip={false}
                isDescription
                canEdit
                onSave={onSave}
            />,
        );

        // When editing ends without a change
        fireEvent.press(screen.getByText(preview));
        fireEvent(screen.getByLabelText('common.description'), 'blur');

        // Then the HTML is not overwritten or needlessly saved
        expect(onSave).not.toHaveBeenCalled();
        expect(screen.getByText(preview)).toBeTruthy();
    });

    it('cancels a multiline paste with Escape and restores the original Markdown', () => {
        // Given an open description editor
        const onSave = jest.fn();
        render(
            <MerchantOrDescriptionCell
                merchantOrDescription={description}
                shouldShowTooltip={false}
                isDescription
                canEdit
                onSave={onSave}
            />,
        );
        fireEvent.press(screen.getByText(preview));

        // When multiline text is pasted and Escape is pressed
        const pasted = `${markdown}\nNew *attendee*`;
        fireEvent.changeText(screen.getByLabelText('common.description'), pasted);
        expect(screen.getByLabelText('common.description').props.value).toBe(pasted);
        const escapeHandler = jest.mocked(useKeyboardShortcut).mock.lastCall?.[1];
        act(() => escapeHandler?.());

        // Then cancellation makes no save and reopening restores the original Markdown
        expect(onSave).not.toHaveBeenCalled();
        fireEvent.press(screen.getByText(preview));
        expect(screen.getByLabelText('common.description').props.value).toBe(markdown);
    });

    it('continues flattening pasted merchant lines and trimming before saving', () => {
        // Given a merchant cell using the same component
        const onSave = jest.fn();
        render(
            <MerchantOrDescriptionCell
                merchantOrDescription="Cafe"
                shouldShowTooltip={false}
                canEdit
                onSave={onSave}
            />,
        );

        // When a merchant with line breaks and surrounding spaces is pasted and saved
        fireEvent.press(screen.getByText('Cafe'));
        const input = screen.getByLabelText('common.merchant');
        fireEvent.changeText(input, '  New\nCafe  ');
        fireEvent(input, 'submitEditing');

        // Then the existing single-line merchant normalization remains intact
        expect(onSave).toHaveBeenCalledWith('New Cafe');
    });
});
