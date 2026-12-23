import {render, screen} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const FIELD_NAME = 'Account number';
const FIELD_VALUE = '000111222333';
const ROW_ACCESSIBILITY_LABEL = `${FIELD_NAME}, ${FIELD_VALUE}`;
const REVIEW_REQUIRED = 'Your review is required';

describe('MenuItem FullStory class', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return waitForBatchedUpdates();
    });

    it('masks a composable row whose value is masked', async () => {
        // Given a composable row with a masked value, like the connected bank account summary
        render(
            <OnyxListItemProvider>
                <MenuItem.Root
                    onPress={jest.fn()}
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                >
                    <MenuItem.Row>
                        <MenuItem.Content>
                            <MenuItem.FieldName>{FIELD_NAME}</MenuItem.FieldName>
                            <MenuItem.FieldValue forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>{FIELD_VALUE}</MenuItem.FieldValue>
                        </MenuItem.Content>
                    </MenuItem.Row>
                </MenuItem.Root>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the row renders
        const row = screen.getByRole(CONST.ROLE.BUTTON);

        // Then the row itself is masked, and its label drops the name and value it would build, because on the web that
        // label is the button's aria-label, which FullStory records even on masked elements
        expect(row.props.fsClass).toBe(CONST.FULLSTORY.CLASS.MASK);
        expect(row.props.accessibilityLabel).toBe('');
    });

    it('leaves a composable row without masked text unmasked', async () => {
        // Given a composable row whose name and value are both readable
        render(
            <OnyxListItemProvider>
                <MenuItem.Root
                    onPress={jest.fn()}
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                >
                    <MenuItem.Row>
                        <MenuItem.Content>
                            <MenuItem.FieldName>{FIELD_NAME}</MenuItem.FieldName>
                            <MenuItem.FieldValue>{FIELD_VALUE}</MenuItem.FieldValue>
                        </MenuItem.Content>
                    </MenuItem.Row>
                </MenuItem.Root>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the row renders
        const row = screen.getByLabelText(ROW_ACCESSIBILITY_LABEL);

        // Then it sets no class, so it keeps the class of its container
        expect(row.props.fsClass).toBeUndefined();
    });

    it('masks a MenuItemField row that passes its own accessibility label', async () => {
        // Given the field preset with a masked value, which names its row itself instead of letting the leaves do it
        render(
            <OnyxListItemProvider>
                <MenuItemField
                    name={FIELD_NAME}
                    value={FIELD_VALUE}
                    onPress={jest.fn()}
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                />
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the row renders
        const row = screen.getByRole(CONST.ROLE.BUTTON);

        // Then the row is masked too, since the masked leaf still reports itself to the row, and the name and value it
        // passes as its label stay out of the recorded aria-label
        expect(row.props.fsClass).toBe(CONST.FULLSTORY.CLASS.MASK);
        expect(row.props.accessibilityLabel).toBe('');
    });

    it('masks a legacy MenuItem row whose title is masked', async () => {
        // Given a legacy row with a masked title, like the rows of ConfirmationStep
        render(
            <OnyxListItemProvider>
                {/* eslint-disable-next-line hosted/no-deprecated-self-closing-jsx -- Existing screens like ConfirmationStep still render the legacy row, so its masking needs coverage. */}
                <MenuItem
                    shouldShowDescriptionOnTop
                    description={FIELD_NAME}
                    title={FIELD_VALUE}
                    onPress={jest.fn()}
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                />
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the row renders, its label repeats the title
        const row = screen.getByRole(CONST.ROLE.BUTTON);

        // Then the row is masked as well as the title, and its label doesn't repeat the title
        expect(row.props.fsClass).toBe(CONST.FULLSTORY.CLASS.MASK);
        expect(row.props.accessibilityLabel).not.toContain(FIELD_VALUE);
    });

    it('still announces that a masked composable row needs review', async () => {
        // Given a masked composable row that needs review, like a private phone number with an error on the profile page
        render(
            <LocaleContextProvider>
                <OnyxListItemProvider>
                    <MenuItem.Root
                        onPress={jest.fn()}
                        sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    >
                        <MenuItem.Row>
                            <MenuItem.Content>
                                <MenuItem.FieldName>{FIELD_NAME}</MenuItem.FieldName>
                                <MenuItem.FieldValue forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>{FIELD_VALUE}</MenuItem.FieldValue>
                            </MenuItem.Content>
                            <MenuItem.Trailing>
                                <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                            </MenuItem.Trailing>
                        </MenuItem.Row>
                    </MenuItem.Root>
                </OnyxListItemProvider>
            </LocaleContextProvider>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the row renders, with no label so it is named from its masked content
        const row = screen.getByRole(CONST.ROLE.BUTTON);

        // Then the review is still announced, since its dot is hidden from screen readers: as the hint on native, and on the
        // web, which has no hint, as a description read from hidden text, so it stays out of the recorded aria-label
        expect(row.props.accessibilityLabel).toBe('');
        expect(row.props.accessibilityHint).toBe(REVIEW_REQUIRED);
        expect(row.props['aria-describedby']).toBe(screen.getByText(REVIEW_REQUIRED, {includeHiddenElements: true}).props.nativeID);
    });

    it('still announces that a masked legacy MenuItem row needs review', async () => {
        // Given a masked legacy row that needs review
        render(
            <LocaleContextProvider>
                <OnyxListItemProvider>
                    {/* eslint-disable-next-line hosted/no-deprecated-self-closing-jsx -- Existing screens like the profile page still render the legacy row, so its masking needs coverage. */}
                    <MenuItem
                        shouldShowDescriptionOnTop
                        description={FIELD_NAME}
                        title={FIELD_VALUE}
                        brickRoadIndicator={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR}
                        onPress={jest.fn()}
                        sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                        forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                    />
                </OnyxListItemProvider>
            </LocaleContextProvider>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the row renders, with no label so it is named from its masked content
        const row = screen.getByRole(CONST.ROLE.BUTTON);

        // Then the review is still announced, as the hint on native and as a description on the web
        expect(row.props.accessibilityLabel).toBe('');
        expect(row.props.accessibilityHint).toBe(REVIEW_REQUIRED);
        expect(row.props['aria-describedby']).toBe(screen.getByText(REVIEW_REQUIRED, {includeHiddenElements: true}).props.nativeID);
    });

    it("doesn't repeat the error of a masked row in its description", async () => {
        // Given a masked legacy row that shows an error and is set to read it with its label
        const errorText = 'Enter a valid phone number';
        render(
            <LocaleContextProvider>
                <OnyxListItemProvider>
                    {/* eslint-disable-next-line hosted/no-deprecated-self-closing-jsx -- Existing screens like the profile page still render the legacy row, so its masking needs coverage. */}
                    <MenuItem
                        title={FIELD_VALUE}
                        errorText={errorText}
                        shouldReadErrorWithLabel
                        onPress={jest.fn()}
                        sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                        forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                    />
                </OnyxListItemProvider>
            </LocaleContextProvider>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the row renders, with no label so it is named from its content
        const row = screen.getByRole(CONST.ROLE.BUTTON);

        // Then the error isn't added as a description, since it is already shown, and read, as part of that content
        expect(row.props.accessibilityLabel).toBe('');
        expect(row.props.accessibilityHint).toBeFalsy();
        expect(row.props['aria-describedby']).toBeUndefined();
        expect(screen.getAllByText(errorText, {includeHiddenElements: true})).toHaveLength(1);
    });
});
