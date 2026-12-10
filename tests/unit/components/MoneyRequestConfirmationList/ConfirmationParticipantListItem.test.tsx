import {render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import ConfirmationParticipantListItem from '@components/MoneyRequestConfirmationList/ConfirmationParticipantListItem';
import type {MoneyRequestConfirmationListItem} from '@components/MoneyRequestConfirmationList/types';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';
import MockText from '@components/Text';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import {setPersonalDetailsList} from '../../../utils/PersonalDetailsTestUtils';
import waitForBatchedUpdatesWithAct from '../../../utils/waitForBatchedUpdatesWithAct';

const ALTERNATE_TEXT_TEST_ID = 'alternate-text';

// Render only the subtitle the wrapper hands to the user row, which is what both the shown subtitle and the screen reader label are built from.
jest.mock('@components/SelectionList/ListItem/BareUserListItem', () => ({
    __esModule: true,
    default: ({item}: {item: MoneyRequestConfirmationListItem}) => <MockText testID={ALTERNATE_TEXT_TEST_ID}>{item.alternateText}</MockText>,
}));

const REPORT_ID = '1';
const POLICY_ID = 'policy1';
const OWNER_ACCOUNT_ID = 1;
const OWNER_LOGIN = 'owner@test.com';
const APPROVER_ACCOUNT_ID = 2;
const APPROVER_LOGIN = 'approver@test.com';

function renderRow(item: MoneyRequestConfirmationListItem) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, PersonalDetailsByLoginProvider]}>
            <ConfirmationParticipantListItem
                item={item}
                showTooltip={false}
                onSelectRow={() => {}}
            />
        </ComposeProviders>,
    );
}

describe('ConfirmationParticipantListItem', () => {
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
        // Given a workspace chat row whose policy sends every report to one approver
        const item: MoneyRequestConfirmationListItem = {keyForList: REPORT_ID, reportID: REPORT_ID, policyID: POLICY_ID, isPolicyExpenseChat: true, alternateText: 'Workspace'};

        // When the row renders
        renderRow(item);
        await waitForBatchedUpdatesWithAct();

        // Then the subtitle names that approver, so the row's screen reader label, which is built from the same text, names them too
        expect(screen.getByTestId(ALTERNATE_TEXT_TEST_ID)).toHaveTextContent('Submits to Jane Approver');
    });

    it('shows who the chat of a workspace created during this flow submits to', async () => {
        // Given a workspace that, like its chat, only exists as a draft because it was created during this flow
        const draftReportID = 'draftReport';
        const draftPolicyID = 'draftPolicy';
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${draftReportID}`, {
            reportID: draftReportID,
            policyID: draftPolicyID,
            ownerAccountID: OWNER_ACCOUNT_ID,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
        } satisfies Report);
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${draftPolicyID}`, {
            id: draftPolicyID,
            name: 'Draft workspace',
            role: CONST.POLICY.ROLE.USER,
            type: CONST.POLICY.TYPE.TEAM,
            owner: OWNER_LOGIN,
            outputCurrency: CONST.CURRENCY.USD,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            approver: APPROVER_LOGIN,
        } satisfies Policy);
        const item: MoneyRequestConfirmationListItem = {keyForList: draftReportID, reportID: draftReportID, policyID: draftPolicyID, isPolicyExpenseChat: true};

        // When the row renders
        renderRow(item);
        await waitForBatchedUpdatesWithAct();

        // Then the subtitle names the draft policy's approver, rather than falling back to Workspace
        expect(screen.getByTestId(ALTERNATE_TEXT_TEST_ID)).toHaveTextContent('Submits to Jane Approver');
    });

    it('labels a workspace chat as a workspace when nobody approves its reports', async () => {
        // Given a workspace chat row whose policy has no approver, so its reports submit to nobody
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL, approver: null, owner: null});
        const item: MoneyRequestConfirmationListItem = {keyForList: REPORT_ID, reportID: REPORT_ID, policyID: POLICY_ID, isPolicyExpenseChat: true};

        // When the row renders
        renderRow(item);
        await waitForBatchedUpdatesWithAct();

        // Then the subtitle says it is a workspace, since there is no approver to name
        expect(screen.getByTestId(ALTERNATE_TEXT_TEST_ID)).toHaveTextContent('Workspace');
    });

    it('labels the self DM as your space', async () => {
        // Given the self DM row, whose option carries no subtitle of its own
        const item: MoneyRequestConfirmationListItem = {keyForList: 'selfDM', reportID: 'selfDM', isSelfDM: true};

        // When the row renders
        renderRow(item);
        await waitForBatchedUpdatesWithAct();

        // Then the subtitle tells the user the expense stays in their own space
        expect(screen.getByTestId(ALTERNATE_TEXT_TEST_ID)).toHaveTextContent('Your space');
    });

    it('labels an invoice room as invoices', async () => {
        // Given an invoice room row, whose option carries no subtitle of its own
        const item: MoneyRequestConfirmationListItem = {keyForList: 'invoiceRoom', reportID: 'invoiceRoom', isInvoiceRoom: true};

        // When the row renders
        renderRow(item);
        await waitForBatchedUpdatesWithAct();

        // Then the subtitle tells the user the expense is sent as an invoice
        expect(screen.getByTestId(ALTERNATE_TEXT_TEST_ID)).toHaveTextContent('Invoices');
    });

    it('leaves the subtitle of a person row alone', async () => {
        // Given a row for a person, whose option already carries their subtitle
        const item: MoneyRequestConfirmationListItem = {keyForList: 'person', accountID: APPROVER_ACCOUNT_ID, alternateText: APPROVER_LOGIN};

        // When the row renders
        renderRow(item);
        await waitForBatchedUpdatesWithAct();

        // Then it keeps that subtitle, since only a report row works out its own
        expect(screen.getByTestId(ALTERNATE_TEXT_TEST_ID)).toHaveTextContent(APPROVER_LOGIN);
    });
});
