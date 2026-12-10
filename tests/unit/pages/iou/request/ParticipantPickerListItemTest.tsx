import {render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';
import MockText from '@components/Text';

import type {OptionWithKey} from '@libs/OptionsListUtils/types';

import ParticipantPickerListItem from '@pages/iou/request/ParticipantPickerListItem';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../../../utils/createMock';
import {setPersonalDetailsList} from '../../../../utils/PersonalDetailsTestUtils';
import waitForBatchedUpdatesWithAct from '../../../../utils/waitForBatchedUpdatesWithAct';

const ALTERNATE_TEXT_TEST_ID = 'alternate-text';

// Render only the subtitle the wrapper hands to the row, which is what both the shown subtitle and the screen reader label are built from.
jest.mock('@components/SelectionList/ListItem/InviteMemberListItem', () => ({
    __esModule: true,
    default: ({item}: {item: OptionWithKey}) => <MockText testID={ALTERNATE_TEXT_TEST_ID}>{item.alternateText}</MockText>,
}));

const REPORT_ID = '1';
const POLICY_ID = 'policy1';
const OWNER_ACCOUNT_ID = 1;
const OWNER_LOGIN = 'owner@test.com';
const APPROVER_ACCOUNT_ID = 2;
const APPROVER_LOGIN = 'approver@test.com';
const LAST_MESSAGE = 'Last message in the chat';

function renderRow(item: OptionWithKey) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, PersonalDetailsByLoginProvider]}>
            <ParticipantPickerListItem
                item={item}
                showTooltip={false}
                onSelectRow={() => {}}
            />
        </ComposeProviders>,
    );
}

describe('ParticipantPickerListItem', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
            reportID: REPORT_ID,
            policyID: POLICY_ID,
            ownerAccountID: OWNER_ACCOUNT_ID,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
        } satisfies Report);
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            id: POLICY_ID,
            name: 'Workspace',
            role: CONST.POLICY.ROLE.USER,
            type: CONST.POLICY.TYPE.TEAM,
            owner: OWNER_LOGIN,
            outputCurrency: CONST.CURRENCY.USD,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            approver: APPROVER_LOGIN,
        } satisfies Policy);
        await setPersonalDetailsList({
            [OWNER_ACCOUNT_ID]: {accountID: OWNER_ACCOUNT_ID, login: OWNER_LOGIN, displayName: 'Owner'},
            [APPROVER_ACCOUNT_ID]: {accountID: APPROVER_ACCOUNT_ID, login: APPROVER_LOGIN, displayName: 'Jane Approver'},
        });
    });

    it('shows who a workspace chat submits to in the row subtitle', async () => {
        // Given a workspace chat the user can pick, whose option still carries its last message as the subtitle
        const item = createMock<OptionWithKey>({keyForList: REPORT_ID, reportID: REPORT_ID, isPolicyExpenseChat: true, isSelected: false, alternateText: LAST_MESSAGE});

        // When the row renders
        renderRow(item);
        await waitForBatchedUpdatesWithAct();

        // Then the subtitle names the approver its expenses go to, so the user can tell the workspaces apart
        expect(screen.getByTestId(ALTERNATE_TEXT_TEST_ID)).toHaveTextContent('Submits to Jane Approver');
    });

    it('shows who the highlighted current destination submits to when the picker is reopened', async () => {
        // Given the workspace chat the expense already goes to, highlighted as selected when the picker is reopened, whose option still carries the workspace name as its subtitle
        const item = createMock<OptionWithKey>({keyForList: REPORT_ID, reportID: REPORT_ID, isPolicyExpenseChat: true, isSelected: true, alternateText: 'Acme'});

        // When the row renders
        renderRow(item);
        await waitForBatchedUpdatesWithAct();

        // Then it still names the approver, because being highlighted does not make it a row of the selected-participants section
        expect(screen.getByTestId(ALTERNATE_TEXT_TEST_ID)).toHaveTextContent('Submits to Jane Approver');
    });

    it('says Workspace for the highlighted current destination when the submitter has no approver', async () => {
        // Given the highlighted current destination on an advanced-approval workspace where the submitter submits to nobody
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            approver: null,
            owner: null,
            employeeList: {[OWNER_LOGIN]: {email: OWNER_LOGIN, submitsTo: ''}},
        });
        const item = createMock<OptionWithKey>({keyForList: REPORT_ID, reportID: REPORT_ID, isPolicyExpenseChat: true, isSelected: true, alternateText: 'Acme'});

        // When the row renders
        renderRow(item);
        await waitForBatchedUpdatesWithAct();

        // Then it says Workspace rather than repeating the workspace name under the title
        expect(screen.getByTestId(ALTERNATE_TEXT_TEST_ID)).toHaveTextContent('Workspace');
    });

    it('keeps the subtitle of an archived workspace chat', async () => {
        // Given an archived workspace chat, which the picker never labelled with its approver
        const item = createMock<OptionWithKey>({
            keyForList: REPORT_ID,
            reportID: REPORT_ID,
            isPolicyExpenseChat: true,
            isSelected: false,
            private_isArchived: true,
            alternateText: LAST_MESSAGE,
        });

        // When the row renders
        renderRow(item);
        await waitForBatchedUpdatesWithAct();

        // Then it keeps its own subtitle
        expect(screen.getByTestId(ALTERNATE_TEXT_TEST_ID)).toHaveTextContent(LAST_MESSAGE);
    });

    it('keeps the subtitle of a person row', async () => {
        // Given a row for a person, whose option already carries their subtitle
        const item = createMock<OptionWithKey>({keyForList: 'person', accountID: APPROVER_ACCOUNT_ID, isSelected: false, alternateText: APPROVER_LOGIN});

        // When the row renders
        renderRow(item);
        await waitForBatchedUpdatesWithAct();

        // Then it keeps that subtitle, since only a workspace chat works out who it submits to
        expect(screen.getByTestId(ALTERNATE_TEXT_TEST_ID)).toHaveTextContent(APPROVER_LOGIN);
    });
});
