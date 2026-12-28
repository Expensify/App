import {render, screen} from '@testing-library/react-native';

import FSClassView from '@components/FSClassView';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import BareUserListItem from '@components/SelectionList/ListItem/BareUserListItem';
import type {ListItem} from '@components/SelectionList/ListItem/types';

import CONST from '@src/CONST';

import React from 'react';

// The tests check the web, where FullStory records accessibility labels; Jest resolves the native file otherwise
let mockCanRecordAccessibilityLabels = true;
jest.mock('@libs/Fullstory/canRecordAccessibilityLabels', () => () => mockCanRecordAccessibilityLabels);
jest.mock('@hooks/useLocalize', () => () => ({translate: jest.fn((path: string) => path), formatPhoneNumber: jest.fn((value: string) => value)}));
jest.mock('@hooks/useOnyx', () => jest.fn(() => [undefined, {status: 'loaded'}]));
jest.mock('@components/SelectionList/ListItemComposed/primitives/ListItemUserAvatar', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItemComposed/primitives/ListItemReportAvatar', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItemComposed/primitives/ListItemWorkspaceAvatar', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItemComposed/primitives/ListItemRightCaret', () => jest.fn(() => null));

const NAME = 'Audit Tester';
const PREVIEW = 'See you at the clinic tomorrow';
const item: ListItem = {text: NAME, alternateText: PREVIEW, keyForList: 'chat'};

describe('BareUserListItem FullStory masking', () => {
    afterEach(() => {
        mockCanRecordAccessibilityLabels = true;
    });

    it('keeps a masked preview out of the label and describes the row by it', () => {
        // Given a row in a masked view whose subtitle is a chat preview, like a masked chat in a chat picker
        render(
            <OnyxListItemProvider>
                <FSClassView forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>
                    <BareUserListItem
                        item={item}
                        showTooltip={false}
                        onSelectRow={jest.fn()}
                    />
                </FSClassView>
            </OnyxListItemProvider>,
        );

        // When screen readers look at the row
        const row = screen.getByRole(CONST.ROLE.OPTION);
        const preview = screen.getByText(PREVIEW);

        // Then the row is named after the chat only, since FullStory records the label as is, and points at the (masked)
        // preview, so screen readers on the web still read it as the row's description
        expect(row.props.accessibilityLabel).toBe(NAME);
        expect(preview.props.nativeID).toBeTruthy();
        expect(row.props['aria-describedby']).toBe(preview.props.nativeID);
    });

    it('keeps the preview in the label of an unmasked row', () => {
        // Given a row outside any masked view
        render(
            <OnyxListItemProvider>
                <BareUserListItem
                    item={item}
                    showTooltip={false}
                    onSelectRow={jest.fn()}
                />
            </OnyxListItemProvider>,
        );

        // When screen readers look at the row
        const row = screen.getByRole(CONST.ROLE.OPTION);

        // Then nothing changes: the preview isn't recorded through the label in an unmasked area, so the label keeps it and the row
        // needs no description
        expect(row.props.accessibilityLabel).toContain(PREVIEW);
        expect(row.props['aria-describedby']).toBeUndefined();
    });
    it('keeps the preview in the label of a masked row on native', () => {
        // Given a masked row on native, where FullStory doesn't record accessibility labels
        mockCanRecordAccessibilityLabels = false;
        render(
            <OnyxListItemProvider>
                <FSClassView forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>
                    <BareUserListItem
                        item={item}
                        showTooltip={false}
                        onSelectRow={jest.fn()}
                    />
                </FSClassView>
            </OnyxListItemProvider>,
        );

        // When screen readers look at the row
        const row = screen.getByRole(CONST.ROLE.OPTION);

        // Then the label keeps the preview, so screen readers still read it, and no description is needed
        expect(row.props.accessibilityLabel).toContain(PREVIEW);
        expect(row.props['aria-describedby']).toBeUndefined();
    });
});
