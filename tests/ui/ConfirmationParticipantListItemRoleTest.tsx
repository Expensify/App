import {render, screen} from '@testing-library/react-native';

import ConfirmationParticipantListItem from '@components/MoneyRequestConfirmationList/ConfirmationParticipantListItem';
import type {MoneyRequestConfirmationListItem} from '@components/MoneyRequestConfirmationList/types';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {ListItemOptionRoleContext} from '@components/SelectionList/ListItemContext';

import CONST from '@src/CONST';

import React from 'react';

jest.mock('@hooks/useLocalize', () => () => ({translate: jest.fn((path: string) => path), formatPhoneNumber: jest.fn((value: string) => value)}));
jest.mock('@hooks/useOnyx', () => jest.fn(() => [undefined, {status: 'loaded'}]));
jest.mock('@hooks/useWorkspaceChatSubtitle', () => jest.fn(() => 'Submits to Audit Tester'));
jest.mock('@components/SelectionList/ListItemComposed/primitives/ListItemUserAvatar', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItemComposed/primitives/ListItemReportAvatar', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItemComposed/primitives/ListItemWorkspaceAvatar', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItemComposed/primitives/ListItemRightCaret', () => jest.fn(() => null));

const workspaceRecipient: MoneyRequestConfirmationListItem = {text: 'Audit Workspace', keyForList: 'workspace', reportID: '1', isPolicyExpenseChat: true};
const personRecipient: MoneyRequestConfirmationListItem = {text: 'Audit Tester', keyForList: 'person', accountID: 1};

describe('ConfirmationParticipantListItem role', () => {
    it.each([
        ['a workspace', workspaceRecipient],
        ['a person', personRecipient],
    ])('keeps the recipient row a button when the recipient is %s', (_name, item) => {
        // Given the recipient row on the expense confirmation, whose list tells its rows they are not choices
        // When it renders
        render(
            <ListItemOptionRoleContext.Provider value={false}>
                <OnyxListItemProvider>
                    <ConfirmationParticipantListItem
                        item={item}
                        showTooltip={false}
                        onSelectRow={jest.fn()}
                    />
                </OnyxListItemProvider>
            </ListItemOptionRoleContext.Provider>,
        );

        // Then it is a button that opens the participant picker, not an option read as "1 of 1"
        expect(screen.getByRole(CONST.ROLE.BUTTON)).toBeOnTheScreen();
        expect(screen.queryByRole(CONST.ROLE.OPTION)).not.toBeOnTheScreen();
    });
});
