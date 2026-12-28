import {act, render} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import KYCWall from '@components/KYCWall';
import type {ContinueActionParams, KYCWallRef} from '@components/KYCWall/types';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import type * as ReportActionsModule from '@libs/actions/Report';
import {moveIOUReportToPolicyAndInviteSubmitter} from '@libs/actions/Report';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {BankAccountList, Policy, Report, ReportActions} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import createRandomReportAction from '../../utils/collections/reportActions';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        navigate: jest.fn(),
        goBack: jest.fn(),
        getActiveRoute: jest.fn(() => ''),
    },
}));

jest.mock('@libs/actions/Report', () => {
    const actual = jest.requireActual<typeof ReportActionsModule>('@libs/actions/Report');
    return {
        ...actual,
        __esModule: true,
        moveIOUReportToPolicy: jest.fn(() => undefined),
        moveIOUReportToPolicyAndInviteSubmitter: jest.fn(() => undefined),
    };
});

const mockedMoveIOUReportToPolicyAndInviteSubmitter = jest.mocked(moveIOUReportToPolicyAndInviteSubmitter);

const POLICY_ID = 'kyc-wall-policy';
const WORKSPACE_CHAT_ID = '300';

const iouReport = {
    reportID: '100',
    chatReportID: '200',
    type: CONST.REPORT.TYPE.IOU,
    ownerAccountID: 2,
    managerID: 1,
    currency: CONST.CURRENCY.USD,
} as Report;

const adminPolicy: Policy = {
    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM, 'Admin workspace'),
    id: POLICY_ID,
    role: CONST.POLICY.ROLE.ADMIN,
    outputCurrency: CONST.CURRENCY.USD,
};

const workspaceChat = {
    reportID: WORKSPACE_CHAT_ID,
    type: CONST.REPORT.TYPE.CHAT,
    chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
    policyID: POLICY_ID,
    ownerAccountID: iouReport.ownerAccountID,
} as Report;

const workspaceChatAction = createRandomReportAction(1);
const workspaceChatActions: ReportActions = {[workspaceChatAction.reportActionID]: workspaceChatAction};

describe('KYCWall', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        IntlStore.load(CONST.LOCALES.EN);
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
    });

    it('should pass the submitter workspace chat actions and the workflow context when moving an IOU report to a workspace', async () => {
        // Given an IOU report payer without a payment method who administers a workspace, is on the ASAP submit beta and tracks expenses
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, adminPolicy);
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.ASAP_SUBMIT]);
        await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.TRACK_BUSINESS});
        let continueAction: ((params?: ContinueActionParams) => void) | undefined;
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentUserPersonalDetailsProvider]}>
                <KYCWall
                    ref={React.createRef<KYCWallRef>()}
                    iouReport={iouReport}
                    chatReportID={iouReport.chatReportID}
                    enablePaymentsRoute={ROUTES.ENABLE_PAYMENTS}
                    onSuccessfulKYC={jest.fn()}
                >
                    {(triggerKYCFlow) => {
                        continueAction = triggerKYCFlow;
                    }}
                </KYCWall>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // And the workspace chat and its actions land in Onyx after the wall rendered
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${WORKSPACE_CHAT_ID}`, workspaceChat);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${WORKSPACE_CHAT_ID}`, workspaceChatActions);
        await waitForBatchedUpdatesWithAct();

        // When the payer picks the workspace to pay through
        act(() => {
            continueAction?.({policy: adminPolicy});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the move should get those actions, because the wall subscribes to the submitter's workspace chats so the report joins the existing chat
        expect(mockedMoveIOUReportToPolicyAndInviteSubmitter.mock.calls.at(0)?.at(2)).toEqual({[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${WORKSPACE_CHAT_ID}`]: workspaceChatActions});

        // And the beta and onboarding choice, because the moved report's next step depends on them
        expect(mockedMoveIOUReportToPolicyAndInviteSubmitter.mock.calls.at(0)?.at(8)).toEqual(expect.objectContaining({isASAPSubmitBetaEnabled: true, isTrackIntentUser: true}));
    });

    it('should not pass workspace chats of other members when moving an IOU report to a workspace', async () => {
        // Given an IOU report payer who administers a workspace where only another member has a workspace chat
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, adminPolicy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${WORKSPACE_CHAT_ID}`, {...workspaceChat, ownerAccountID: 3});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${WORKSPACE_CHAT_ID}`, workspaceChatActions);
        let continueAction: ((params?: ContinueActionParams) => void) | undefined;
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentUserPersonalDetailsProvider]}>
                <KYCWall
                    ref={React.createRef<KYCWallRef>()}
                    iouReport={iouReport}
                    chatReportID={iouReport.chatReportID}
                    enablePaymentsRoute={ROUTES.ENABLE_PAYMENTS}
                    onSuccessfulKYC={jest.fn()}
                >
                    {(triggerKYCFlow) => {
                        continueAction = triggerKYCFlow;
                    }}
                </KYCWall>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the payer picks the workspace to pay through
        act(() => {
            continueAction?.({policy: adminPolicy});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the move should get no workspace chat actions, because only the submitter's own workspace chat can receive the report
        expect(mockedMoveIOUReportToPolicyAndInviteSubmitter.mock.calls.at(0)?.at(2)).toEqual({});
    });

    it('opens the Fix page when the expense report workspace account failed validation', async () => {
        // Given an expense report whose workspace account failed validation with a return code
        const bankAccountID = 500;
        const expenseReport: Report = {...iouReport, reportID: '101', type: CONST.REPORT.TYPE.EXPENSE, policyID: POLICY_ID};
        const workspace: Policy = {
            ...adminPolicy,
            achAccount: {bankAccountID, accountNumber: 'XXXX1111', routingNumber: '123456789', addressName: 'Workspace', bankName: 'Bank', reimburser: ''},
        };
        const bankAccountList: BankAccountList = {
            [bankAccountID]: {
                methodID: bankAccountID,
                bankCurrency: CONST.CURRENCY.USD,
                bankCountry: CONST.COUNTRY.US,
                accountData: {bankAccountID, type: CONST.BANK_ACCOUNT.TYPE.BUSINESS, state: CONST.BANK_ACCOUNT.STATE.VALIDATION_FAILED, additionalData: {lastNocCode: 'R03'}},
            },
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, workspace);
        await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, bankAccountList);
        let continueAction: ((params?: ContinueActionParams) => void) | undefined;
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentUserPersonalDetailsProvider]}>
                <KYCWall
                    ref={React.createRef<KYCWallRef>()}
                    iouReport={expenseReport}
                    chatReportID={expenseReport.chatReportID}
                    enablePaymentsRoute={ROUTES.ENABLE_PAYMENTS}
                    onSuccessfulKYC={jest.fn()}
                >
                    {(triggerKYCFlow) => {
                        continueAction = triggerKYCFlow;
                    }}
                </KYCWall>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the admin picks the business bank account to pay
        act(() => {
            continueAction?.({paymentMethod: CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT, policy: workspace});
        });
        await waitForBatchedUpdatesWithAct();

        // Then only the Fix page opens, because the regular setup can't recover an account that failed validation
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).toHaveBeenCalledWith(createDynamicRoute(DYNAMIC_ROUTES.FIX_BANK_ACCOUNT.getRoute(String(bankAccountID))));
    });
});
