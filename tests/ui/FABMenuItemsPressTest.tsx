import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useCreateReport from '@hooks/useCreateReport';

import type * as AppActions from '@libs/actions/App';
import {showSupportalPermissionDenied} from '@libs/actions/App';
import type * as MoneyRequestActions from '@libs/actions/IOU/MoneyRequest';
import {startDistanceRequest, startMoneyRequest} from '@libs/actions/IOU/MoneyRequest';
import {navigateToQuickAction} from '@libs/actions/QuickActionNavigation';
import type * as ReportActions from '@libs/actions/Report';
import {startNewChat} from '@libs/actions/Report';
import {WRITE_COMMANDS} from '@libs/API/types';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type * as SubscriptionUtils from '@libs/SubscriptionUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';

import FABPopoverMenu from '@pages/inbox/sidebar/FABPopoverContent/FABPopoverMenu';
import CreateReportMenuItem from '@pages/inbox/sidebar/FABPopoverContent/menuItems/CreateReportMenuItem';
import ExpenseMenuItem from '@pages/inbox/sidebar/FABPopoverContent/menuItems/ExpenseMenuItem';
import InvoiceMenuItem from '@pages/inbox/sidebar/FABPopoverContent/menuItems/InvoiceMenuItem';
import NewChatMenuItem from '@pages/inbox/sidebar/FABPopoverContent/menuItems/NewChatMenuItem';
import NewWorkspaceMenuItem from '@pages/inbox/sidebar/FABPopoverContent/menuItems/NewWorkspaceMenuItem';
import QuickActionMenuItem from '@pages/inbox/sidebar/FABPopoverContent/menuItems/QuickActionMenuItem';
import TrackDistanceMenuItem from '@pages/inbox/sidebar/FABPopoverContent/menuItems/TrackDistanceMenuItem';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Session} from '@src/types/onyx';
import type {DistanceExpenseType} from '@src/types/onyx/IOU';
import type Transaction from '@src/types/onyx/Transaction';

import type {ReactElement} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import {createPolicyExpenseChat} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// The popover and the focus trap only wrap the menu, so they render their children directly.
jest.mock(
    '@components/PopoverWithMeasuredContent',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@components/FocusTrap/FocusTrapForModal',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);

// A narrow layout, where the menu runs an item only after it has hidden
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: true}));

// The test finishes the hide itself by running the menu's close callback, since the animation can't run here
const mockClose = jest.fn<void, [(() => void | Promise<void>)?]>();
jest.mock('@libs/actions/Modal', () => ({close: (onModalCloseCallback?: () => void | Promise<void>) => mockClose(onModalCloseCallback)}));

const mockInterceptAnonymousUser = jest.fn<void, [() => void, unknown]>((callback) => callback());
jest.mock('@libs/interceptAnonymousUser', () => (callback: () => void, session: unknown) => mockInterceptAnonymousUser(callback, session));

jest.mock('@libs/actions/IOU/MoneyRequest', () => ({
    ...jest.requireActual<typeof MoneyRequestActions>('@libs/actions/IOU/MoneyRequest'),
    startMoneyRequest: jest.fn(),
    startDistanceRequest: jest.fn(),
}));
jest.mock('@libs/actions/Report', () => ({
    ...jest.requireActual<typeof ReportActions>('@libs/actions/Report'),
    startNewChat: jest.fn(),
}));
jest.mock('@libs/actions/App', () => ({
    ...jest.requireActual<typeof AppActions>('@libs/actions/App'),
    showSupportalPermissionDenied: jest.fn(),
}));
jest.mock('@libs/actions/QuickActionNavigation', () => ({navigateToQuickAction: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn()}));
jest.mock('@libs/SubscriptionUtils', () => ({
    ...jest.requireActual<typeof SubscriptionUtils>('@libs/SubscriptionUtils'),
    shouldRestrictUserBillableActions: jest.fn(() => false),
}));
jest.mock('@hooks/useCreateReport', () => jest.fn());

const mockBlockDistanceRequestIfNeeded = jest.fn<boolean, []>(() => false);
jest.mock('@hooks/useBlockDistanceRequest', () => () => mockBlockDistanceRequestIfNeeded);

const REPORT_ID = 'report-123';
const ACCOUNT_ID = 42;
const EMAIL = 'user@test.com';
// The sessions differ only in their token, so the same user stays signed in and every item stays visible
const SESSION: Session = {accountID: ACCOUNT_ID, email: EMAIL, authToken: 'token-at-press'};
const CHANGED_SESSION: Session = {accountID: ACCOUNT_ID, email: EMAIL, authToken: 'token-later'};
const SUPPORTAL_SESSION: Session = {...SESSION, authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT};
const DRAFT_ID = 'draft-1';
const LATER_DRAFT_ID = 'draft-2';
const OWNER_BILLING_GRACE_PERIOD_END = 1700000000;
const AMOUNT_OWED = 1500;
const USER_BILLING_GRACE_PERIOD_END_KEY = `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}${ACCOUNT_ID}` as const;
const USER_BILLING_GRACE_PERIOD_END = {value: 1700000001};
const ACTIVE_POLICY_ID = '1234';
const POLICY_CHAT_REPORT_ID = '1235';
const WORKSPACE_NAME = 'Workspace at press';

const draftKey = (id: string) => `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${id}` as const;

/** Stores what the press reads. Called again while the menu hides, to change it. */
const seed = async ({session, draftID, lastDistanceExpenseType, amountOwed}: {session: Session; draftID: string; lastDistanceExpenseType: DistanceExpenseType; amountOwed: number}) => {
    await act(async () => {
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: session,
            [ONYXKEYS.NVP_LAST_DISTANCE_EXPENSE_TYPE]: lastDistanceExpenseType,
            [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: amountOwed,
            [ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: OWNER_BILLING_GRACE_PERIOD_END,
            [USER_BILLING_GRACE_PERIOD_END_KEY]: USER_BILLING_GRACE_PERIOD_END,
        });
        await Onyx.set(draftKey(draftID), {...createRandomTransaction(0), transactionID: draftID} satisfies Transaction);
    });
};
const PRESS_TIME = {session: SESSION, draftID: DRAFT_ID, lastDistanceExpenseType: CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER, amountOwed: AMOUNT_OWED} as const;
const CHANGED = {session: CHANGED_SESSION, draftID: LATER_DRAFT_ID, lastDistanceExpenseType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL, amountOwed: AMOUNT_OWED + 1} as const;

/** An active workspace where the user is an admin with invoices on, and their own workspace chat in it */
const seedWorkspace = async () => {
    await act(async () => {
        await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, ACTIVE_POLICY_ID);
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${ACTIVE_POLICY_ID}`, {
            ...createRandomPolicy(Number(ACTIVE_POLICY_ID), CONST.POLICY.TYPE.TEAM),
            name: WORKSPACE_NAME,
            role: CONST.POLICY.ROLE.ADMIN,
            areInvoicesEnabled: true,
            pendingAction: null,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${POLICY_CHAT_REPORT_ID}`, {
            ...createPolicyExpenseChat(Number(POLICY_CHAT_REPORT_ID)),
            reportID: POLICY_CHAT_REPORT_ID,
            policyID: ACTIVE_POLICY_ID,
            ownerAccountID: ACCOUNT_ID,
        });
    });
};

const renderInMenu = async (item: ReactElement) => {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentUserPersonalDetailsProvider]}>
            <FABPopoverMenu
                isVisible
                onClose={jest.fn()}
                anchorRef={{current: null}}
            >
                {item}
            </FABPopoverMenu>
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
};

const press = async (sentryLabel: string) => {
    fireEvent.press(screen.getByTestId(sentryLabel), {nativeEvent: {}});
    await waitForBatchedUpdatesWithAct();
};

const finishHidingMenu = async () => {
    expect(mockClose).toHaveBeenCalledTimes(1);
    await act(async () => {
        await mockClose.mock.lastCall?.[0]?.();
        await waitForBatchedUpdates();
    });
};

describe('FAB menu items pressed in the menu on a narrow layout', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
        });
    });

    it.each([
        {
            name: 'Expense',
            item: <ExpenseMenuItem reportID={REPORT_ID} />,
            label: CONST.SENTRY_LABEL.FAB_MENU.CREATE_EXPENSE,
            action: startMoneyRequest,
            args: [CONST.IOU.TYPE.CREATE, REPORT_ID, [DRAFT_ID], undefined, undefined, undefined, true],
        },
        {
            name: 'Invoice',
            item: <InvoiceMenuItem reportID={REPORT_ID} />,
            label: CONST.SENTRY_LABEL.FAB_MENU.SEND_INVOICE,
            hasWorkspace: true,
            action: startMoneyRequest,
            args: [CONST.IOU.TYPE.INVOICE, REPORT_ID, [DRAFT_ID], undefined, undefined, undefined, true],
        },
        {name: 'New chat', item: <NewChatMenuItem />, label: CONST.SENTRY_LABEL.FAB_MENU.START_CHAT, action: startNewChat, args: []},
        {
            name: 'New workspace',
            item: <NewWorkspaceMenuItem />,
            label: CONST.SENTRY_LABEL.FAB_MENU.NEW_WORKSPACE,
            action: Navigation.navigate,
            args: [createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_CONFIRMATION.path)],
        },
        {
            name: 'Track distance',
            item: <TrackDistanceMenuItem reportID={REPORT_ID} />,
            label: CONST.SENTRY_LABEL.FAB_MENU.TRACK_DISTANCE,
            action: startDistanceRequest,
            args: [CONST.IOU.TYPE.CREATE, REPORT_ID, [DRAFT_ID], CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER, undefined, undefined, true],
        },
    ])('$name acts once the menu has hidden, with the values stored at the press', async ({item, label, action, args, hasWorkspace}) => {
        // Given stored values and the item in the FAB menu (Invoice shows only for an admin of a workspace with invoices on)
        if (hasWorkspace) {
            await seedWorkspace();
        }
        await seed(PRESS_TIME);
        await renderInMenu(item);

        // When the user presses the item, and Onyx changes while the menu is still hiding
        await press(label);
        await seed(CHANGED);

        // Then nothing happens while the menu is on screen
        expect(action).not.toHaveBeenCalled();

        // When the menu has hidden
        await finishHidingMenu();

        // Then the item acts once with the values stored at the press
        expect(action).toHaveBeenCalledTimes(1);
        expect(action).toHaveBeenCalledWith(...args);
        expect(mockInterceptAnonymousUser).toHaveBeenCalledWith(expect.any(Function), expect.objectContaining(SESSION));
    });

    it('New chat denies a supportal session from the press once the menu has hidden', async () => {
        // Given a support agent session
        await seed({...PRESS_TIME, session: SUPPORTAL_SESSION});
        await renderInMenu(<NewChatMenuItem />);

        // When the agent presses New chat, and the session changes while the menu is still hiding
        await press(CONST.SENTRY_LABEL.FAB_MENU.START_CHAT);
        await seed(CHANGED);

        // Then the denial does not open behind the closing menu
        expect(showSupportalPermissionDenied).not.toHaveBeenCalled();

        // When the menu has hidden
        await finishHidingMenu();

        // Then the session of the press decides, so the agent is denied and no chat starts
        expect(showSupportalPermissionDenied).toHaveBeenCalledWith({command: WRITE_COMMANDS.OPEN_REPORT});
        expect(startNewChat).not.toHaveBeenCalled();
    });

    it('Track distance does not start the request when the workspace blocks it', async () => {
        // Given a workspace that blocks distance requests
        await seed(PRESS_TIME);
        mockBlockDistanceRequestIfNeeded.mockReturnValueOnce(true);
        await renderInMenu(<TrackDistanceMenuItem reportID={REPORT_ID} />);

        // When the user presses the item and the menu hides
        await press(CONST.SENTRY_LABEL.FAB_MENU.TRACK_DISTANCE);
        await finishHidingMenu();

        // Then the block check runs and no request starts
        expect(mockBlockDistanceRequestIfNeeded).toHaveBeenCalledTimes(1);
        expect(startDistanceRequest).not.toHaveBeenCalled();
    });

    it("Track distance takes the distance type from the report's workspace as stored at the press", async () => {
        // Given a report in a workspace that requires a mapped route, so the stored odometer type becomes a map request
        await seedWorkspace();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${ACTIVE_POLICY_ID}`, {requireMapOrGPS: true});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, policyID: ACTIVE_POLICY_ID});
        });
        await seed(PRESS_TIME);
        await renderInMenu(<TrackDistanceMenuItem reportID={REPORT_ID} />);

        // When the user presses the item, and the workspace stops requiring the map while the menu is still hiding
        await press(CONST.SENTRY_LABEL.FAB_MENU.TRACK_DISTANCE);
        await seed(CHANGED);
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${ACTIVE_POLICY_ID}`, {requireMapOrGPS: false});
        });
        await finishHidingMenu();

        // Then the request starts as a map request, because the workspace required the map at the press
        expect(startDistanceRequest).toHaveBeenCalledWith(CONST.IOU.TYPE.CREATE, REPORT_ID, [DRAFT_ID], CONST.IOU.REQUEST_TYPE.DISTANCE_MAP, undefined, undefined, true);
    });

    it("Create report runs useCreateReport's handler at the press and passes it menuHidden", async () => {
        // Given the handler useCreateReport returns
        const createReport = jest.fn<Promise<void>, [Promise<void>?]>(() => Promise.resolve());
        jest.mocked(useCreateReport).mockReturnValue(createReport);
        await renderInMenu(<CreateReportMenuItem />);

        // When the user presses Create report
        await press(CONST.SENTRY_LABEL.FAB_MENU.CREATE_REPORT);

        // Then the handler runs before the menu has hidden, with the promise it awaits before acting (see useCreateReportTest)
        expect(createReport).toHaveBeenCalledWith(expect.any(Promise));
    });

    describe('Quick action', () => {
        const expectPressTimeBillingCheck = () =>
            expect(shouldRestrictUserBillableActions).toHaveBeenCalledWith(
                expect.objectContaining({id: ACTIVE_POLICY_ID, name: WORKSPACE_NAME}),
                OWNER_BILLING_GRACE_PERIOD_END,
                {[USER_BILLING_GRACE_PERIOD_END_KEY]: USER_BILLING_GRACE_PERIOD_END},
                AMOUNT_OWED,
                ACCOUNT_ID,
            );

        it('starts the scan request once the menu has hidden, with the values stored at the press', async () => {
            // Given a workspace with no saved quick action, so the item offers a scan
            await seedWorkspace();
            await seed(PRESS_TIME);
            await renderInMenu(<QuickActionMenuItem reportID={REPORT_ID} />);

            // When the user presses the item, and Onyx changes while the menu is still hiding
            await press(CONST.SENTRY_LABEL.FAB_MENU.QUICK_ACTION);
            await seed(CHANGED);

            // Then nothing opens under the closing menu
            expect(startMoneyRequest).not.toHaveBeenCalled();

            // When the menu has hidden
            await finishHidingMenu();

            // Then the guard, the billing check and the scan request get the values of the press
            expect(mockInterceptAnonymousUser).toHaveBeenCalledWith(expect.any(Function), expect.objectContaining(SESSION));
            expectPressTimeBillingCheck();
            expect(startMoneyRequest).toHaveBeenCalledTimes(1);
            expect(startMoneyRequest).toHaveBeenCalledWith(CONST.IOU.TYPE.SUBMIT, POLICY_CHAT_REPORT_ID, [DRAFT_ID], CONST.IOU.REQUEST_TYPE.SCAN, true, undefined, true);
        });

        it('runs the saved quick action once the menu has hidden, with the values stored at the press', async () => {
            // Given a saved manual request quick action in the user's workspace chat
            await seedWorkspace();
            await act(async () => {
                await Onyx.set(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE, {action: CONST.QUICK_ACTIONS.REQUEST_MANUAL, chatReportID: POLICY_CHAT_REPORT_ID});
            });
            await seed(PRESS_TIME);
            await renderInMenu(<QuickActionMenuItem reportID={REPORT_ID} />);

            // When the user presses the item, and Onyx changes while the menu is still hiding, the workspace included
            await press(CONST.SENTRY_LABEL.FAB_MENU.QUICK_ACTION);
            await seed(CHANGED);
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${ACTIVE_POLICY_ID}`, {name: 'Workspace later'});
            });

            // Then nothing opens under the closing menu
            expect(navigateToQuickAction).not.toHaveBeenCalled();

            // When the menu has hidden
            await finishHidingMenu();

            // Then the guard and the quick action run once with the values stored at the press
            expect(navigateToQuickAction).toHaveBeenCalledTimes(1);
            expect(mockInterceptAnonymousUser).toHaveBeenCalledWith(expect.any(Function), expect.objectContaining(SESSION));
            const params = jest.mocked(navigateToQuickAction).mock.calls.at(-1)?.at(0);
            expect(params).toEqual(expect.objectContaining({draftTransactionIDs: [DRAFT_ID], lastDistanceExpenseType: CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER}));

            // When the quick action calls selectOption with the billing check on
            params?.selectOption(jest.fn(), true);

            // Then the billing check gets the workspace and the values stored at the press
            expectPressTimeBillingCheck();
        });
    });
});
