import {fireEvent, render, renderHook, screen} from '@testing-library/react-native';

import DropdownFieldRow from '@components/DropdownFieldRow';
import {LocaleContextProvider} from '@components/LocaleContextProvider';

import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import type {ComponentRef} from 'react';
import type {View} from 'react-native';

import React, {createRef} from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const FIELD_NAME = 'Category';
const FIELD_VALUE = 'Travel';
const RIGHT_LABEL = 'Automatic';
const ACCESSIBILITY_LABEL = 'Attendees, John Doe';
const ERROR_TEXT = 'Multiple attendees required for this category';
const REVIEW_REQUIRED = 'Your review is required';

// `MenuItem.Root` drops a press it was handed no event for, so every press here carries one.
const pressRow = () => fireEvent.press(screen.getByTestId('category-row'), {nativeEvent: {}});

describe('DropdownFieldRow', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    describe('right label', () => {
        it('drops the label once the field holds a value', () => {
            // Given a row whose label answers "what goes here" rather than describing the value
            render(
                <DropdownFieldRow
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    name={FIELD_NAME}
                    value={FIELD_VALUE}
                    rightLabel={RIGHT_LABEL}
                    shouldKeepRightLabelWhenFilled={false}
                    onPress={jest.fn()}
                />,
            );

            // When the field has a value
            // Then the label has said its piece and goes, the way `Required` does
            expect(screen.queryByText(RIGHT_LABEL)).toBeNull();
        });

        it('keeps the label when it describes the value the field holds', () => {
            // Given a row whose label describes the value itself, e.g. a category Concierge picked
            render(
                <DropdownFieldRow
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    name={FIELD_NAME}
                    value={FIELD_VALUE}
                    rightLabel={RIGHT_LABEL}
                    shouldKeepRightLabelWhenFilled
                    onPress={jest.fn()}
                />,
            );

            // When the field has a value
            // Then the label survives it, or a field the app filled in would read as one the user chose
            expect(screen.getByText(RIGHT_LABEL)).toBeOnTheScreen();
        });

        it('shows the label while the field is empty', () => {
            // Given a row with no value yet
            render(
                <DropdownFieldRow
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    name={FIELD_NAME}
                    rightLabel={RIGHT_LABEL}
                    onPress={jest.fn()}
                />,
            );

            // When the field is empty
            // Then the label is what tells the user the field still wants something
            expect(screen.getByText(RIGHT_LABEL)).toBeOnTheScreen();
        });
    });

    describe('press handling', () => {
        it('opens the selector for a signed-in user', () => {
            // Given a signed-in session
            const onPress = jest.fn();
            render(
                <DropdownFieldRow
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    name={FIELD_NAME}
                    value={FIELD_VALUE}
                    onPress={onPress}
                    testID="category-row"
                />,
            );

            // When the row is pressed
            pressRow();

            // Then it opens the field's selector
            expect(onPress).toHaveBeenCalledTimes(1);
        });

        it('does not open the selector for an anonymous user', async () => {
            // Given an anonymous session, which every other `MenuItem` preset guards against
            await Onyx.merge(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS});
            await waitForBatchedUpdates();

            const onPress = jest.fn();
            render(
                <DropdownFieldRow
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    name={FIELD_NAME}
                    value={FIELD_VALUE}
                    onPress={onPress}
                    testID="category-row"
                />,
            );

            // When the row is pressed
            pressRow();

            // Then the sign-in prompt takes over instead of the field's selector
            expect(onPress).not.toHaveBeenCalled();
        });

        it('has no press handler at all when the field cannot be changed', () => {
            // Given a field nobody can change
            const onPress = jest.fn();
            render(
                <DropdownFieldRow
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    name={FIELD_NAME}
                    value={FIELD_VALUE}
                    isInteractive={false}
                    onPress={onPress}
                    testID="category-row"
                />,
            );

            // When the row is pressed
            pressRow();

            // Then nothing opens, and the row is not offered as a control at all: a locked field stays one of the
            // form's fields, but reads as a disabled input rather than as something to tap
            expect(onPress).not.toHaveBeenCalled();
            expect(screen.queryByRole('button')).toBeNull();
        });
    });

    describe('link', () => {
        it('links to the page the row opens', () => {
            // Given a row that opens its own page
            render(
                <DropdownFieldRow
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    name={FIELD_NAME}
                    value={FIELD_VALUE}
                    onPress={jest.fn()}
                    linkRoute={ROUTES.SETTINGS_PROFILE.route}
                    testID="category-row"
                />,
            );

            // When the row renders
            // Then it is a link to that page, so it can be opened in a new tab
            expect(screen.getByRole('link').props.href).toBe(`/${ROUTES.SETTINGS_PROFILE.route}`);
        });

        it('is not a link when the field cannot be changed', () => {
            // Given a locked field that would otherwise link to its page
            render(
                <DropdownFieldRow
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    name={FIELD_NAME}
                    value={FIELD_VALUE}
                    isInteractive={false}
                    onPress={jest.fn()}
                    linkRoute={ROUTES.SETTINGS_PROFILE.route}
                    testID="category-row"
                />,
            );

            // When the row renders
            // Then it offers no link, since there is nothing the user can change there
            expect(screen.queryByRole('link')).toBeNull();
        });
    });

    describe('dropdown state', () => {
        it('reports expanded on the element a screen reader focuses', () => {
            // Given a row whose list is open
            render(
                <DropdownFieldRow
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    name={FIELD_NAME}
                    value={FIELD_VALUE}
                    onPress={jest.fn()}
                    testID="category-row"
                    isExpanded
                />,
            );

            // When the row is read out
            const row = screen.getByTestId('category-row');

            // Then the state sits on the pressable, which carries the button role and takes screen reader focus.
            // On a wrapper around it the state is never announced.
            expect(row).toBeExpanded();
        });

        it('reports collapsed while the list is closed', () => {
            // Given a dropdown row whose list is not open
            render(
                <DropdownFieldRow
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    name={FIELD_NAME}
                    value={FIELD_VALUE}
                    onPress={jest.fn()}
                    testID="category-row"
                    isExpanded={false}
                />,
            );

            // When the row is read out
            // Then it reads as a dropdown that is closed, rather than as a plain link
            expect(screen.getByTestId('category-row')).toBeCollapsed();
        });

        it('says nothing about expansion for a row with no list to open', () => {
            // Given a row that opens a page rather than a list in place
            render(
                <DropdownFieldRow
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    name={FIELD_NAME}
                    value={FIELD_VALUE}
                    onPress={jest.fn()}
                    testID="category-row"
                />,
            );

            // When the row is read out
            // Then it is neither expanded nor collapsed: it does not read as a dropdown at all
            const row = screen.getByTestId('category-row');
            expect(row).not.toBeExpanded();
            expect(row).not.toBeCollapsed();
        });
    });

    describe('error announcement', () => {
        it('announces that the row needs a review after the label', async () => {
            // Given a row in an error state that names itself, the way the Attendees row does
            render(
                <LocaleContextProvider>
                    <DropdownFieldRow
                        sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                        name={FIELD_NAME}
                        value={FIELD_VALUE}
                        accessibilityLabel={ACCESSIBILITY_LABEL}
                        errorText={ERROR_TEXT}
                        onPress={jest.fn()}
                    />
                </LocaleContextProvider>,
            );

            // When the row is read out
            // Then the review prompt follows the label, since the error message sits outside the focusable row
            expect(await screen.findByLabelText(`${ACCESSIBILITY_LABEL}. ${REVIEW_REQUIRED}`)).toBeOnTheScreen();
        });

        it('reads the error message itself when the form asks for it', async () => {
            // Given a row on a form whose error message is the only way to learn what is wrong with the field
            render(
                <LocaleContextProvider>
                    <DropdownFieldRow
                        sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                        name={FIELD_NAME}
                        value={FIELD_VALUE}
                        accessibilityLabel={ACCESSIBILITY_LABEL}
                        errorText={ERROR_TEXT}
                        shouldReadErrorWithLabel
                        onPress={jest.fn()}
                    />
                </LocaleContextProvider>,
            );

            // When the row is read out
            // Then the message follows the review prompt, since it sits outside the focusable row
            expect(await screen.findByLabelText(`${ACCESSIBILITY_LABEL}. ${REVIEW_REQUIRED}. ${ERROR_TEXT}`)).toBeOnTheScreen();
        });

        it('says nothing about a review while the field has no error', async () => {
            // Given a row with no error
            render(
                <LocaleContextProvider>
                    <DropdownFieldRow
                        sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                        name={FIELD_NAME}
                        value={FIELD_VALUE}
                        accessibilityLabel={ACCESSIBILITY_LABEL}
                        onPress={jest.fn()}
                    />
                </LocaleContextProvider>,
            );

            // When the row is read out
            // Then only its label is announced
            expect(await screen.findByLabelText(ACCESSIBILITY_LABEL)).toBeOnTheScreen();
        });
    });

    describe('read-only presentation', () => {
        it('renders a field the user cannot change as a disabled input', () => {
            const {result} = renderHook(() => useThemeStyles());

            // Given a field nobody can change
            render(
                <DropdownFieldRow
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    name={FIELD_NAME}
                    value={FIELD_VALUE}
                    isInteractive={false}
                    onPress={jest.fn()}
                    testID="category-row"
                />,
            );

            // When the form renders it
            const row = screen.getByTestId('category-row');

            // Then it keeps the bordered container every other field on the form has, rather than dropping to a
            // borderless push row, and is greyed the way a disabled text input is
            expect(row).toHaveStyle({borderWidth: result.current.moneyRequestFieldRow.borderWidth});
            expect(row).toHaveStyle(result.current.moneyRequestFieldRowDisabled);
        });

        it('stacks the field name right on its value, as a text input does', () => {
            // Given a field holding a value
            render(
                <DropdownFieldRow
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    name={FIELD_NAME}
                    value={FIELD_VALUE}
                    isInteractive={false}
                    onPress={jest.fn()}
                />,
            );

            // When the form renders it
            let contentCell = screen.getByText(FIELD_NAME).parent;
            while (contentCell && String(contentCell.type) !== 'View') {
                contentCell = contentCell.parent;
            }

            // Then nothing separates the name from the value, so the row is as tall as a text input beside it
            expect(contentCell).toHaveStyle({gap: 0});
        });
    });

    describe('row ref', () => {
        it('hands the pressable row to the caller', () => {
            // Given a form that scrolls to and focuses its first invalid field through a ref
            const rowRef = createRef<ComponentRef<typeof View>>();
            render(
                <DropdownFieldRow
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    name={FIELD_NAME}
                    value={FIELD_VALUE}
                    onPress={jest.fn()}
                    rowRef={rowRef}
                    testID="category-row"
                />,
            );

            // When the row mounts
            // Then the ref points at the row itself, so focus lands on the field rather than on a wrapper
            expect(rowRef.current).not.toBeNull();
        });
    });

    describe('layout reporting', () => {
        it('reports the layout of the bordered box to whatever anchors to the row', () => {
            // Given a row wrapped by something that needs its position, e.g. the rate row's educational tooltip,
            // which only shows once its child has reported a layout
            const onLayout = jest.fn();
            render(
                <DropdownFieldRow
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    name={FIELD_NAME}
                    value={FIELD_VALUE}
                    onPress={jest.fn()}
                    onLayout={onLayout}
                    testID="category-row"
                />,
            );

            // When the bordered box is laid out
            const layoutEvent = {nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 64}}};
            fireEvent(screen.getByTestId('category-row'), 'layout', layoutEvent);

            // Then the layout reaches the caller instead of being dropped, so the tooltip can measure and show
            expect(onLayout).toHaveBeenCalledWith(layoutEvent);
        });
    });
});
