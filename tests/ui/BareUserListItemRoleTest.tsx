import {fireEvent, render, screen} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import BareUserListItem from '@components/SelectionList/ListItem/BareUserListItem';
import type {ListItem} from '@components/SelectionList/ListItem/types';
import {ListItemOptionRoleContext} from '@components/SelectionList/ListItemContext';

import CONST from '@src/CONST';

import React from 'react';

jest.mock('@hooks/useLocalize', () => () => ({translate: jest.fn((path: string) => path), formatPhoneNumber: jest.fn((value: string) => value)}));
jest.mock('@hooks/useOnyx', () => jest.fn(() => [undefined, {status: 'loaded'}]));
jest.mock('@components/SelectionList/ListItemComposed/primitives/ListItemUserAvatar', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItemComposed/primitives/ListItemReportAvatar', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItemComposed/primitives/ListItemWorkspaceAvatar', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItemComposed/primitives/ListItemRightCaret', () => jest.fn(() => null));

const item: ListItem = {text: 'Audit Tester', keyForList: 'recipient'};

function renderRow(listShouldUseOptionRole?: boolean) {
    const row = (
        <OnyxListItemProvider>
            <BareUserListItem
                item={item}
                showTooltip={false}
                onSelectRow={jest.fn()}
            />
        </OnyxListItemProvider>
    );
    return render(listShouldUseOptionRole === undefined ? row : <ListItemOptionRoleContext.Provider value={listShouldUseOptionRole}>{row}</ListItemOptionRoleContext.Provider>);
}

describe('BareUserListItem role', () => {
    it('keeps the button role in a list whose rows are not choices', () => {
        // Given a row that navigates, like the recipient on the expense confirmation, in a list that is not a listbox
        // When it renders
        renderRow(false);

        // Then it stays a button, so screen readers say it can be activated instead of reading it as "1 of 1"
        expect(screen.getByRole(CONST.ROLE.BUTTON)).toBeOnTheScreen();
    });

    it('stays a listbox option by default, as single-select lists expect', () => {
        // Given a row in a single-select list
        // When it renders with the default role
        renderRow();

        // Then it keeps the option role those lists rely on
        expect(screen.getByRole(CONST.ROLE.OPTION)).toBeOnTheScreen();
    });

    it('exposes the user and group action as separate buttons without labeling the outer row', () => {
        // Given a New Chat result with a separate action to add the user to a group
        const result = {...item, alternateText: 'audit@example.com', isSelected: false};
        const selectUser = jest.fn();
        const addToGroup = jest.fn();
        render(
            <OnyxListItemProvider>
                <BareUserListItem
                    item={{
                        ...result,
                        actionElement: (
                            <PressableWithoutFeedback
                                accessibilityLabel="Add Audit Tester to group"
                                role={CONST.ROLE.BUTTON}
                                onPress={addToGroup}
                                sentryLabel={CONST.SENTRY_LABEL.NEW_CHAT.ADD_TO_GROUP_BUTTON}
                            />
                        ),
                    }}
                    showTooltip={false}
                    onSelectRow={selectUser}
                />
            </OnyxListItemProvider>,
        );

        // When the user activates the result by its inner label
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'common.select, Audit Tester, audit@example.com'}));

        // Then it selects the row without pressing the separate group action or duplicating the row label
        expect(selectUser).toHaveBeenCalledTimes(1);
        expect(addToGroup).not.toHaveBeenCalled();
        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}${item.keyForList}`)).not.toHaveProp('accessibilityLabel');
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Add Audit Tester to group'})).toBeOnTheScreen();
    });
});
