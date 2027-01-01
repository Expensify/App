import {fireEvent, render, screen} from '@testing-library/react-native';

import MoneyRequestReportTransactionsNavigation from '@components/MoneyRequestReportView/MoneyRequestReportTransactionsNavigation';

import {createTransactionThreadReport, openReport} from '@libs/actions/Report';
import {clearActiveTransactionIDs} from '@libs/actions/TransactionThreadNavigation';
import {getMovedSentMoneyThreadReportID, getReportIDToOpenForExpense} from '@libs/TransactionThreadNavigationUtils';

import Navigation from '@navigation/Navigation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import type {ValueOf} from 'type-fest';

import React from 'react';

/**
 * These tests verify the navigation resolution of MoneyRequestReportTransactionsNavigation:
 * given a transaction list (and optionally a search snapshot), pressing prev/next should resolve
 * and navigate to the correct target reportID for each direction. The heavy hooks are mocked so
 * the real selectors and the onNext/onPrevious branching logic are exercised in isolation.
 */

type MockOnyxState = {
    transactionIDsList: string[] | undefined;
    snapshotHash: string | undefined;
    snapshot: {data: Record<string, unknown>} | undefined;
    siblingDescriptors: Record<string, unknown> | undefined;
    transactionsCollection: Record<string, unknown>;
    reportActionsCollection: Record<string, unknown>;
    reportsCollection: Record<string, unknown>;
    modal: Record<string, unknown> | undefined;
    onboarding: Record<string, unknown> | undefined;
};

const mockState: MockOnyxState = {
    transactionIDsList: undefined,
    snapshotHash: undefined,
    snapshot: undefined,
    siblingDescriptors: undefined,
    transactionsCollection: {},
    reportActionsCollection: {},
    reportsCollection: {},
    modal: undefined,
    onboarding: undefined,
};

type KeyboardShortcutRegistration = {
    callback: (event?: KeyboardEvent) => void;
    config: {captureOnInputs?: boolean; isActive?: boolean; shouldPreventDefault?: boolean};
};

// The latest registration per key, so a test can check whether a shortcut is active and fire it like a key press would.
const mockKeyboardShortcuts = new Map<string, KeyboardShortcutRegistration>();

jest.mock('@hooks/useKeyboardShortcut', () => ({
    __esModule: true,
    default: (shortcut: {shortcutKey: string}, callback: KeyboardShortcutRegistration['callback'], config: KeyboardShortcutRegistration['config']) => {
        mockKeyboardShortcuts.set(shortcut.shortcutKey, {callback, config});
    },
}));

jest.mock('@libs/getPlatform', () => ({
    __esModule: true,
    default: () => 'web',
}));

const mockUseOnyx = jest.fn();
const mockMarkReportRHPWidth = jest.fn();

jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    default: (...args: unknown[]) => mockUseOnyx(...args),
}));

jest.mock('@hooks/useThemeStyles', () => ({
    __esModule: true,
    default: () => ({}),
}));

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string, params?: Record<string, unknown>) => (params ? `${key}:${JSON.stringify(params)}` : key)}),
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: () => ({accountID: 1, email: 'me@example.com'}),
}));

jest.mock('@components/WideRHPContextProvider', () => ({
    useWideRHPActions: () => ({markReportRHPWidth: mockMarkReportRHPWidth}),
}));

jest.mock('@components/OnyxListItemProvider', () => ({
    usePersonalDetails: () => ({}),
}));

const mockIsOffline = {value: false};

jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: () => ({isOffline: mockIsOffline.value}),
}));

// Only useIsFocused is overridden; findFocusedRoute is the real one, since the teardown assertions depend on it.
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useIsFocused: () => true,
}));

// The Home review content swap reads the screen's route, and these tests render the arrows outside a navigator.
jest.mock('@hooks/usePlayHomeTodoContentSwap', () => () => jest.fn());

const mockSingleExpenseReportView = {shouldUseSingleExpenseTableView: false};

jest.mock('@hooks/useSingleExpenseReportView', () => ({
    __esModule: true,
    default: () => ({shouldUseSingleExpenseTableView: mockSingleExpenseReportView.shouldUseSingleExpenseTableView}),
}));

type ReactActual = {createElement: typeof React.createElement; Fragment: typeof React.Fragment};
type ReactNativeActual = {
    Pressable: React.ComponentType<{testID?: string; accessibilityState?: {disabled?: boolean}; onPress?: () => void}>;
    Text: React.ComponentType<{children?: React.ReactNode}>;
};

jest.mock('@components/Text', () => {
    const {Text} = jest.requireActual<ReactNativeActual>('react-native');
    return {__esModule: true, default: Text};
});

// The disabled flag is recorded on `accessibilityState` rather than forwarded to `Pressable`'s `disabled` prop
// on purpose. A disabled Pressable returns `onStartShouldSetResponder: () => false`, RNTL then refuses to dispatch
// the event, and `expect(setParams).not.toHaveBeenCalled()` becomes vacuous: it can't tell "correctly disabled"
// from "handler bailed silently". Keeping the press live makes the two assertions independent.
jest.mock('@components/PrevNextButtons', () => {
    const ReactLib = jest.requireActual<ReactActual>('react');
    const {Pressable} = jest.requireActual<ReactNativeActual>('react-native');
    return {
        __esModule: true,
        default: (props: {onNext: () => void; onPrevious: () => void; isNextButtonDisabled?: boolean; isPrevButtonDisabled?: boolean}) =>
            ReactLib.createElement(
                ReactLib.Fragment,
                null,
                ReactLib.createElement(Pressable, {testID: 'prev-button', accessibilityState: {disabled: !!props.isPrevButtonDisabled}, onPress: () => props.onPrevious()}),
                ReactLib.createElement(Pressable, {testID: 'next-button', accessibilityState: {disabled: !!props.isNextButtonDisabled}, onPress: () => props.onNext()}),
            ),
    };
});

jest.mock('@navigation/Navigation', () => ({
    __esModule: true,
    default: {
        setParams: jest.fn(),
        getActiveRoute: jest.fn(() => 'active-route'),
    },
}));

const makeRootState = (focusedRouteName: string) => ({index: 0, routes: [{key: 'k', name: focusedRouteName}]});
const mockGetRootState = jest.fn(() => makeRootState('testRoute'));
// The report of the screen the arrows are rendered on: an expense's thread or a report. Undefined unless a test sets it.
const mockRouteReportID: {value: string | undefined} = {value: undefined};

jest.mock('@navigation/navigationRef', () => ({
    __esModule: true,
    default: {
        getRootState: () => mockGetRootState(),
        getCurrentRoute: jest.fn(() => (mockRouteReportID.value ? {key: 'current', name: 'testRoute', params: {reportID: mockRouteReportID.value}} : undefined)),
    },
}));

jest.mock('@libs/actions/Report', () => ({
    createTransactionThreadReport: jest.fn(() => undefined),
    setOptimisticTransactionThread: jest.fn(),
    openReport: jest.fn(),
}));

jest.mock('@libs/actions/TransactionThreadNavigation', () => ({
    CAROUSEL_SOURCE: jest.requireActual<{CAROUSEL_SOURCE: unknown}>('@libs/actions/TransactionThreadNavigation').CAROUSEL_SOURCE,
    clearActiveTransactionIDs: jest.fn(),
    getActiveTransactionIDs: jest.fn(() => ({})),
}));

jest.mock('@libs/TransactionThreadNavigationUtils', () => ({
    getReportIDToOpenForExpense: jest.fn(() => 'resolved-descriptor-report'),
    getMovedSentMoneyThreadReportID: jest.fn(() => undefined),
}));

const makeIOUAction = (
    transactionID: string,
    {
        childReportID,
        reportID,
        type = CONST.IOU.REPORT_ACTION_TYPE.CREATE,
        IOUDetails,
    }: {childReportID?: string; reportID: string; type?: ValueOf<typeof CONST.IOU.REPORT_ACTION_TYPE>; IOUDetails?: {amount: number; currency: string; comment: string}},
) => ({
    reportActionID: `action_${transactionID}`,
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    originalMessage: {IOUTransactionID: transactionID, type, IOUDetails},
    childReportID,
    reportID,
});

const CURRENT_ID = 'tCur';
const PREV_ID = 'tPrev';
const NEXT_ID = 'tNext';

const resetMockState = () => {
    mockState.transactionIDsList = [PREV_ID, CURRENT_ID, NEXT_ID];
    mockState.snapshotHash = undefined;
    mockState.snapshot = undefined;
    mockState.siblingDescriptors = undefined;
    mockState.transactionsCollection = {};
    mockState.reportActionsCollection = {};
    mockState.reportsCollection = {};
    mockState.modal = undefined;
    mockState.onboarding = undefined;
    mockKeyboardShortcuts.clear();
    mockGetRootState.mockReturnValue(makeRootState('testRoute'));
    mockIsOffline.value = false;
    mockRouteReportID.value = undefined;
    mockSingleExpenseReportView.shouldUseSingleExpenseTableView = false;
};

const setupUseOnyx = () => {
    mockUseOnyx.mockImplementation((key: string, options?: {selector?: (data: unknown) => unknown}) => {
        const selector = options?.selector;
        // Every branch returns the full `[value, metadata]` tuple `useOnyx` returns.
        const loaded = (value: unknown) => [value, {status: 'loaded'}];
        if (key === ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS) {
            return loaded(mockState.transactionIDsList);
        }
        if (key === ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_SNAPSHOT_HASH) {
            return loaded(mockState.snapshotHash);
        }
        if (key === `${ONYXKEYS.COLLECTION.SNAPSHOT}${mockState.snapshotHash}`) {
            return loaded(mockState.snapshot);
        }
        if (key === ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_THREAD_REPORT_IDS) {
            return loaded(mockState.siblingDescriptors);
        }
        if (key === ONYXKEYS.COLLECTION.TRANSACTION) {
            return loaded(selector ? selector(mockState.transactionsCollection) : undefined);
        }
        if (key === ONYXKEYS.COLLECTION.REPORT_ACTIONS) {
            return loaded(selector ? selector(mockState.reportActionsCollection) : undefined);
        }
        if (key === ONYXKEYS.RAM_ONLY_MODAL) {
            return loaded(selector ? selector(mockState.modal) : mockState.modal);
        }
        if (key === ONYXKEYS.NVP_ONBOARDING) {
            return loaded(selector ? selector(mockState.onboarding) : mockState.onboarding);
        }
        if (key.startsWith(ONYXKEYS.COLLECTION.REPORT)) {
            return loaded(mockState.reportsCollection[key]);
        }
        // NVP_INTRO_SELECTED, BETAS and anything else are not relevant to resolution.
        return loaded(undefined);
    });
};

const renderNavigation = () => render(<MoneyRequestReportTransactionsNavigation currentTransactionID={CURRENT_ID} />);

// Navigation.setParams is deferred inside requestAnimationFrame. Run it synchronously so the resolved
// navigation happens during the press and can be asserted immediately afterwards.
const expectArrowDisabled = (testID: string, isDisabled: boolean) => {
    expect(screen.getByTestId(testID).props.accessibilityState).toEqual({disabled: isDisabled});
};

const press = (testID: string) => {
    global.requestAnimationFrame = (callback: FrameRequestCallback) => {
        callback(0);
        return 0;
    };
    fireEvent.press(screen.getByTestId(testID));
};

const pressKey = (shortcutKey: string, {defaultPrevented = false} = {}) => {
    global.requestAnimationFrame = (callback: FrameRequestCallback) => {
        callback(0);
        return 0;
    };
    const event = new KeyboardEvent('keydown', {key: shortcutKey, cancelable: true});
    if (defaultPrevented) {
        event.preventDefault();
    }
    mockKeyboardShortcuts.get(shortcutKey)?.callback(event);
};

const isShortcutActive = (shortcutKey: string) => !!mockKeyboardShortcuts.get(shortcutKey)?.config.isActive;

describe('MoneyRequestReportTransactionsNavigation', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        resetMockState();
        setupUseOnyx();
    });

    describe('one-transaction parent report', () => {
        beforeEach(() => {
            mockState.transactionsCollection = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${CURRENT_ID}`]: {transactionID: CURRENT_ID, reportID: 'rCur'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${PREV_ID}`]: {transactionID: PREV_ID, reportID: 'rPrev'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${NEXT_ID}`]: {transactionID: NEXT_ID, reportID: 'rNext'},
            };
            mockState.reportsCollection = {
                [`${ONYXKEYS.COLLECTION.REPORT}rPrev`]: {reportID: 'rPrev', transactionCount: 1},
                [`${ONYXKEYS.COLLECTION.REPORT}rNext`]: {reportID: 'rNext', transactionCount: 1},
            };
        });

        it('navigates next to the parent reportID', () => {
            renderNavigation();

            press('next-button');

            expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({reportID: 'rNext', reportActionID: undefined, anchorTransactionID: NEXT_ID}));
            expect(mockMarkReportRHPWidth).toHaveBeenCalledWith('rNext', 'wide');
        });

        it('navigates previous to the parent reportID', () => {
            renderNavigation();

            press('prev-button');

            expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({reportID: 'rPrev', reportActionID: undefined, anchorTransactionID: PREV_ID}));
            expect(mockMarkReportRHPWidth).toHaveBeenCalledWith('rPrev', 'wide');
        });

        describe('in the table view', () => {
            beforeEach(() => {
                mockSingleExpenseReportView.shouldUseSingleExpenseTableView = true;
                mockState.reportActionsCollection = {
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}rNext`]: {actionNext: makeIOUAction(NEXT_ID, {childReportID: 'threadNext', reportID: 'rNext'})},
                };
                mockState.reportsCollection = {
                    ...mockState.reportsCollection,
                    [`${ONYXKEYS.COLLECTION.REPORT}threadNext`]: {reportID: 'threadNext', parentReportID: 'rNext'},
                };
            });

            it("opens the sibling's thread from an expense", () => {
                // Given an expense opened as its thread, as from the duplicate review list. The sibling's single-expense
                // report would show the sibling as a table row, so opening it would leave the expense view.
                mockRouteReportID.value = 'threadCur';
                renderNavigation();

                // When the next arrow is pressed
                press('next-button');

                // Then the sibling opens as its own thread, so the user keeps seeing an expense
                expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({reportID: 'threadNext', anchorTransactionID: NEXT_ID}));
            });

            it("opens the sibling's report from a report", () => {
                // Given the arrows rendered on the expense's own report, whose screen can't show a thread
                mockRouteReportID.value = 'rCur';
                renderNavigation();

                // When the next arrow is pressed
                press('next-button');

                // Then the sibling's report opens, instead of a thread that this screen would show as an empty report
                expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({reportID: 'rNext', anchorTransactionID: NEXT_ID}));
            });

            it("waits for the sibling's report actions before opening its thread from an expense", () => {
                // Given an expense opened as its thread, and a sibling whose report actions haven't loaded, so its thread
                // isn't known yet
                mockRouteReportID.value = 'threadCur';
                mockState.reportActionsCollection = {};
                renderNavigation();

                // When the next arrow is pressed
                press('next-button');

                // Then the sibling's report actions are fetched first, instead of opening the sibling's report
                expect(openReport).toHaveBeenCalledWith(expect.objectContaining({reportID: 'rNext'}));
                expect(Navigation.setParams).not.toHaveBeenCalled();
            });

            it("opens a sent-money sibling's report once its report actions load", () => {
                // Given an expense opened as its thread, and a sent-money sibling whose report actions haven't loaded, so
                // the press waits for them
                mockRouteReportID.value = 'threadCur';
                mockState.reportActionsCollection = {};
                jest.mocked(getReportIDToOpenForExpense).mockReturnValue('rNext');
                const {rerender} = renderNavigation();
                press('next-button');
                expect(Navigation.setParams).not.toHaveBeenCalled();

                // When the fetch returns the sibling's only money request action, a sent-money pay action, which isn't a
                // creation action
                mockState.reportActionsCollection = {
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}rNext`]: {
                        actionNext: makeIOUAction(NEXT_ID, {
                            reportID: 'rNext',
                            type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                            IOUDetails: {amount: 1000, currency: CONST.CURRENCY.USD, comment: ''},
                        }),
                    },
                };
                rerender(<MoneyRequestReportTransactionsNavigation currentTransactionID={CURRENT_ID} />);

                // Then the first press still goes through, instead of waiting for a creation action that will never come
                expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({reportID: 'rNext', anchorTransactionID: NEXT_ID}));
            });

            it("opens the pay action's thread of a Pay someone sibling moved to a workspace", () => {
                // Given an expense opened as its thread, and a sibling sent with Pay someone whose report was moved to a
                // workspace, so its report would show the money as a table row
                mockRouteReportID.value = 'threadCur';
                mockState.reportActionsCollection = {
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}rNext`]: {
                        actionNext: makeIOUAction(NEXT_ID, {
                            childReportID: 'payThreadNext',
                            reportID: 'rNext',
                            type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                            IOUDetails: {amount: 1000, currency: CONST.CURRENCY.USD, comment: ''},
                        }),
                    },
                };
                jest.mocked(getMovedSentMoneyThreadReportID).mockReturnValueOnce('payThreadNext');
                renderNavigation();

                // When the next arrow is pressed
                press('next-button');

                // Then the sibling opens as its pay action's thread, as its row does, instead of its report's table
                expect(getMovedSentMoneyThreadReportID).toHaveBeenCalledWith(expect.objectContaining({reportID: 'rNext', transaction: expect.objectContaining({transactionID: NEXT_ID})}));
                expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({reportID: 'payThreadNext', anchorTransactionID: NEXT_ID}));
                expect(getReportIDToOpenForExpense).not.toHaveBeenCalled();
            });

            it("keeps waiting when the sibling's report actions load without its creation action", () => {
                // Given an expense opened as its thread, and a sibling whose report actions haven't loaded, so the press
                // waits for them
                mockRouteReportID.value = 'threadCur';
                mockState.reportActionsCollection = {};
                const {rerender} = renderNavigation();
                press('next-button');

                // When the sibling's report actions load, but without the sibling's creation action, and the sibling
                // isn't a sent-money expense
                mockState.reportActionsCollection = {
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}rNext`]: {actionOther: makeIOUAction('otherTransaction', {reportID: 'rNext'})},
                };
                rerender(<MoneyRequestReportTransactionsNavigation currentTransactionID={CURRENT_ID} />);

                // Then the press keeps waiting, so the user doesn't land on the sibling's report instead of its expense
                expect(Navigation.setParams).not.toHaveBeenCalled();
            });
        });
    });

    describe('resolves siblings and parents from the search snapshot', () => {
        beforeEach(() => {
            // Live collections are intentionally empty; everything is only in the snapshot.
            mockState.snapshotHash = 'hash1';
            mockState.snapshot = {
                data: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${CURRENT_ID}`]: {transactionID: CURRENT_ID, reportID: 'rCur'},
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${PREV_ID}`]: {transactionID: PREV_ID, reportID: 'rPrev'},
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${NEXT_ID}`]: {transactionID: NEXT_ID, reportID: 'rNext'},
                    [`${ONYXKEYS.COLLECTION.REPORT}rPrev`]: {reportID: 'rPrev', transactionCount: 1},
                    [`${ONYXKEYS.COLLECTION.REPORT}rNext`]: {reportID: 'rNext', transactionCount: 1},
                },
            };
        });

        it('navigates next using snapshot-only data', () => {
            renderNavigation();

            press('next-button');

            expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({reportID: 'rNext', anchorTransactionID: NEXT_ID}));
        });

        it('navigates previous using snapshot-only data', () => {
            renderNavigation();

            press('prev-button');

            expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({reportID: 'rPrev', anchorTransactionID: PREV_ID}));
        });
    });

    describe('multi-transaction parent with an existing thread', () => {
        beforeEach(() => {
            mockState.transactionsCollection = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${CURRENT_ID}`]: {transactionID: CURRENT_ID, reportID: 'rCur'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${PREV_ID}`]: {transactionID: PREV_ID, reportID: 'rPrev'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${NEXT_ID}`]: {transactionID: NEXT_ID, reportID: 'rNext'},
            };
            mockState.reportActionsCollection = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}rPrev`]: {actionPrev: makeIOUAction(PREV_ID, {childReportID: 'threadPrev', reportID: 'rPrev'})},
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}rNext`]: {actionNext: makeIOUAction(NEXT_ID, {childReportID: 'threadNext', reportID: 'rNext'})},
            };
            mockState.reportsCollection = {
                [`${ONYXKEYS.COLLECTION.REPORT}rPrev`]: {reportID: 'rPrev', transactionCount: 2},
                [`${ONYXKEYS.COLLECTION.REPORT}rNext`]: {reportID: 'rNext', transactionCount: 2},
            };
        });

        it('navigates next to the existing transaction thread reportID', () => {
            renderNavigation();

            press('next-button');

            expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({reportID: 'threadNext', anchorTransactionID: NEXT_ID}));
            expect(mockMarkReportRHPWidth).toHaveBeenCalledWith('threadNext', 'wide');
        });

        it('navigates previous to the existing transaction thread reportID', () => {
            renderNavigation();

            press('prev-button');

            expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({reportID: 'threadPrev', anchorTransactionID: PREV_ID}));
            expect(mockMarkReportRHPWidth).toHaveBeenCalledWith('threadPrev', 'wide');
        });
    });

    describe('left and right arrow keys', () => {
        beforeEach(() => {
            mockState.transactionsCollection = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${CURRENT_ID}`]: {transactionID: CURRENT_ID, reportID: 'rCur'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${PREV_ID}`]: {transactionID: PREV_ID, reportID: 'rPrev'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${NEXT_ID}`]: {transactionID: NEXT_ID, reportID: 'rNext'},
            };
            mockState.reportActionsCollection = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}rPrev`]: {actionPrev: makeIOUAction(PREV_ID, {childReportID: 'threadPrev', reportID: 'rPrev'})},
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}rNext`]: {actionNext: makeIOUAction(NEXT_ID, {childReportID: 'threadNext', reportID: 'rNext'})},
            };
            mockState.reportsCollection = {
                [`${ONYXKEYS.COLLECTION.REPORT}rPrev`]: {reportID: 'rPrev', transactionCount: 2},
                [`${ONYXKEYS.COLLECTION.REPORT}rNext`]: {reportID: 'rNext', transactionCount: 2},
            };
        });

        it('moves to the next expense on the right arrow and the previous one on the left arrow', () => {
            // Given an expense with a sibling on each side
            renderNavigation();

            // When the right arrow is pressed
            pressKey(CONST.KEYBOARD_SHORTCUTS.ARROW_RIGHT.shortcutKey);

            // Then it navigates to the next expense, the same as the on-screen next arrow
            expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({reportID: 'threadNext', anchorTransactionID: NEXT_ID}));

            // When the left arrow is pressed
            pressKey(CONST.KEYBOARD_SHORTCUTS.ARROW_LEFT.shortcutKey);

            // Then it navigates to the previous expense, the same as the on-screen previous arrow
            expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({reportID: 'threadPrev', anchorTransactionID: PREV_ID}));
        });

        it('leaves the arrow keys to text inputs', () => {
            // Given the expense navigation is rendered
            renderNavigation();

            // Then neither shortcut captures keys typed into a text input, so editing keeps moving the cursor
            expect(mockKeyboardShortcuts.get(CONST.KEYBOARD_SHORTCUTS.ARROW_LEFT.shortcutKey)?.config.captureOnInputs).toBe(false);
            expect(mockKeyboardShortcuts.get(CONST.KEYBOARD_SHORTCUTS.ARROW_RIGHT.shortcutKey)?.config.captureOnInputs).toBe(false);
        });

        it('does nothing at the last expense, the same as the disabled next arrow', () => {
            // Given the current expense is the last one in the list
            mockState.transactionIDsList = [PREV_ID, CURRENT_ID];
            renderNavigation();

            // When the right arrow is pressed
            pressKey(CONST.KEYBOARD_SHORTCUTS.ARROW_RIGHT.shortcutKey);

            // Then it stays on the current expense
            expect(Navigation.setParams).not.toHaveBeenCalled();
        });

        it('does nothing at the first expense, the same as the disabled previous arrow', () => {
            // Given the current expense is the first one in the list
            mockState.transactionIDsList = [CURRENT_ID, NEXT_ID];
            renderNavigation();

            // When the left arrow is pressed
            pressKey(CONST.KEYBOARD_SHORTCUTS.ARROW_LEFT.shortcutKey);

            // Then it stays on the current expense
            expect(Navigation.setParams).not.toHaveBeenCalled();
        });

        it('keeps both arrow keys active at the last expense so the browser does not scroll the page behind the RHP', () => {
            // Given the current expense is the last one in the list, and nothing in the RHP has focus to take the key
            mockState.transactionIDsList = [PREV_ID, CURRENT_ID];
            renderNavigation();

            // When the registered shortcuts are inspected before any key is pressed, since the bug is about what's registered at the edge

            // Then both shortcuts stay active and keep preventing the default, so an arrow press with nowhere to go
            // doesn't fall through to the browser and scroll the report table behind the expense
            expect(isShortcutActive(CONST.KEYBOARD_SHORTCUTS.ARROW_LEFT.shortcutKey)).toBe(true);
            expect(isShortcutActive(CONST.KEYBOARD_SHORTCUTS.ARROW_RIGHT.shortcutKey)).toBe(true);
            expect(mockKeyboardShortcuts.get(CONST.KEYBOARD_SHORTCUTS.ARROW_RIGHT.shortcutKey)?.config.shouldPreventDefault).not.toBe(false);
        });

        it('gives the arrow keys up while a modal or popover opens on top of the expense', () => {
            // Given a popover (e.g. a context menu) is opening over the expense, which uses the arrow keys itself
            mockState.modal = {isVisible: true, willAlertModalBecomeVisible: true, isPopover: true};
            renderNavigation();

            // Then neither shortcut is active
            expect(isShortcutActive(CONST.KEYBOARD_SHORTCUTS.ARROW_LEFT.shortcutKey)).toBe(false);
            expect(isShortcutActive(CONST.KEYBOARD_SHORTCUTS.ARROW_RIGHT.shortcutKey)).toBe(false);
        });

        it('keeps the arrow keys while only the RHP the expense lives in marks the modal visible', () => {
            // Given the RHP marks the modal visible on focus, with nothing opened on top of it
            mockState.modal = {isVisible: true, type: CONST.MODAL.MODAL_TYPE.RIGHT_DOCKED};
            renderNavigation();

            // Then both shortcuts stay active
            expect(isShortcutActive(CONST.KEYBOARD_SHORTCUTS.ARROW_LEFT.shortcutKey)).toBe(true);
            expect(isShortcutActive(CONST.KEYBOARD_SHORTCUTS.ARROW_RIGHT.shortcutKey)).toBe(true);
        });

        it('ignores an arrow key that something focused has already handled', () => {
            // Given the expense navigation is rendered
            renderNavigation();

            // When an arrow key arrives that a focused menu or list already handled
            pressKey(CONST.KEYBOARD_SHORTCUTS.ARROW_RIGHT.shortcutKey, {defaultPrevented: true});

            // Then it doesn't also move to another expense, so keyboard and assistive tech navigation keep working
            expect(Navigation.setParams).not.toHaveBeenCalled();
        });
    });

    describe('live report actions take precedence over a stale snapshot copy', () => {
        beforeEach(() => {
            mockState.transactionsCollection = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${CURRENT_ID}`]: {transactionID: CURRENT_ID, reportID: 'rCur'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${PREV_ID}`]: {transactionID: PREV_ID, reportID: 'rPrev'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${NEXT_ID}`]: {transactionID: NEXT_ID, reportID: 'rNext'},
            };
            mockState.reportActionsCollection = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}rPrev`]: {actionPrev: makeIOUAction(PREV_ID, {childReportID: 'threadPrev', reportID: 'rPrev'})},
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}rNext`]: {actionNext: makeIOUAction(NEXT_ID, {childReportID: 'threadNext', reportID: 'rNext'})},
            };
            mockState.reportsCollection = {
                [`${ONYXKEYS.COLLECTION.REPORT}rPrev`]: {reportID: 'rPrev', transactionCount: 2},
                [`${ONYXKEYS.COLLECTION.REPORT}rNext`]: {reportID: 'rNext', transactionCount: 2},
            };
            mockState.snapshotHash = 'hash1';
            mockState.snapshot = {
                data: {
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}rPrev`]: {actionPrev: makeIOUAction(PREV_ID, {reportID: 'rPrev'})},
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}rNext`]: {actionNext: makeIOUAction(NEXT_ID, {reportID: 'rNext'})},
                },
            };
        });

        it('navigates next to the live thread instead of creating a duplicate', () => {
            renderNavigation();

            press('next-button');

            expect(createTransactionThreadReport).not.toHaveBeenCalled();
            expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({reportID: 'threadNext', anchorTransactionID: NEXT_ID}));
        });

        it('navigates previous to the live thread instead of creating a duplicate', () => {
            renderNavigation();

            press('prev-button');

            expect(createTransactionThreadReport).not.toHaveBeenCalled();
            expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({reportID: 'threadPrev', anchorTransactionID: PREV_ID}));
        });
    });

    describe('multi-transaction parent without a thread', () => {
        beforeEach(() => {
            mockState.transactionsCollection = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${CURRENT_ID}`]: {transactionID: CURRENT_ID, reportID: 'rCur'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${PREV_ID}`]: {transactionID: PREV_ID, reportID: 'rPrev'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${NEXT_ID}`]: {transactionID: NEXT_ID, reportID: 'rNext'},
            };
            mockState.reportActionsCollection = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}rPrev`]: {actionPrev: makeIOUAction(PREV_ID, {reportID: 'rPrev'})},
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}rNext`]: {actionNext: makeIOUAction(NEXT_ID, {reportID: 'rNext'})},
            };
            mockState.reportsCollection = {
                [`${ONYXKEYS.COLLECTION.REPORT}rPrev`]: {reportID: 'rPrev', transactionCount: 2},
                [`${ONYXKEYS.COLLECTION.REPORT}rNext`]: {reportID: 'rNext', transactionCount: 2},
            };
        });

        // Thread creation is delegated to the shared resolver so that both directions, and the other screens that
        // open a single expense, agree on where an expense opens.
        it('resolves the target through the shared resolver and navigates next', () => {
            jest.mocked(getReportIDToOpenForExpense).mockReturnValue('createdNext');
            renderNavigation();

            press('next-button');

            expect(getReportIDToOpenForExpense).toHaveBeenCalledWith(
                expect.objectContaining({reportID: 'rNext', transaction: expect.objectContaining({transactionID: NEXT_ID})}),
                expect.anything(),
            );
            expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({reportID: 'createdNext', anchorTransactionID: NEXT_ID}));
        });

        it('resolves the target through the shared resolver and navigates previous', () => {
            jest.mocked(getReportIDToOpenForExpense).mockReturnValue('createdPrev');
            renderNavigation();

            press('prev-button');

            expect(getReportIDToOpenForExpense).toHaveBeenCalledWith(
                expect.objectContaining({reportID: 'rPrev', transaction: expect.objectContaining({transactionID: PREV_ID})}),
                expect.anything(),
            );
            expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({reportID: 'createdPrev', anchorTransactionID: PREV_ID}));
        });
    });

    describe('fetching a sibling parent report whose actions are not loaded', () => {
        beforeEach(() => {
            // Reported siblings on multi-expense reports whose actions were never fetched, so a press has to load the parent report first.
            mockState.transactionsCollection = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${CURRENT_ID}`]: {transactionID: CURRENT_ID, reportID: 'rCur'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${PREV_ID}`]: {transactionID: PREV_ID, reportID: 'rPrev'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${NEXT_ID}`]: {transactionID: NEXT_ID, reportID: 'rNext'},
            };
            mockState.reportsCollection = {
                [`${ONYXKEYS.COLLECTION.REPORT}rPrev`]: {reportID: 'rPrev', transactionCount: 2},
                [`${ONYXKEYS.COLLECTION.REPORT}rNext`]: {reportID: 'rNext', transactionCount: 2},
            };
        });

        it('passes a pending guided setup to openReport so the onboarding data is still sent', () => {
            // Given a user who hasn't finished the guided setup
            mockState.onboarding = {hasCompletedGuidedSetupFlow: false};
            renderNavigation();

            // When they move to the next expense, whose parent report actions still need to be fetched
            press('next-button');

            // Then openReport gets the completion state from the component, not from a module-level Onyx subscription
            expect(openReport).toHaveBeenCalledWith(expect.objectContaining({reportID: 'rNext', hasCompletedGuidedSetupFlow: false}));
            expect(Navigation.setParams).not.toHaveBeenCalled();
        });

        it('passes a completed guided setup to openReport so no onboarding data is added', () => {
            // Given a user who finished the guided setup
            mockState.onboarding = {hasCompletedGuidedSetupFlow: true};
            renderNavigation();

            // When they move to the previous expense, whose parent report actions still need to be fetched
            press('prev-button');

            // Then openReport is told the setup is complete, so fetching the parent report doesn't post the guided setup again
            expect(openReport).toHaveBeenCalledWith(expect.objectContaining({reportID: 'rPrev', hasCompletedGuidedSetupFlow: true}));
        });

        it('passes a completed guided setup when the onboarding NVP has no flag, so no duplicate onboarding tasks are sent', () => {
            // Given an onboarding NVP without the completion flag
            mockState.onboarding = {};
            renderNavigation();

            // When they move to the next expense, whose parent report actions still need to be fetched
            press('next-button');

            // Then openReport is told the setup is complete, the same as every other caller, so the guided setup is skipped
            expect(openReport).toHaveBeenCalledWith(expect.objectContaining({reportID: 'rNext', hasCompletedGuidedSetupFlow: true}));
        });

        it('does not fetch the parent report while offline', () => {
            // Given a user who is offline
            mockState.onboarding = {hasCompletedGuidedSetupFlow: false};
            mockIsOffline.value = true;
            renderNavigation();

            // When they move to the next expense
            press('next-button');

            // Then no fetch is staged, because there is nothing to wait for offline
            expect(openReport).not.toHaveBeenCalled();
        });
    });

    describe('snapshot-backed sibling descriptors', () => {
        beforeEach(() => {
            mockState.transactionsCollection = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${CURRENT_ID}`]: {transactionID: CURRENT_ID, reportID: 'rCur'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${PREV_ID}`]: {transactionID: PREV_ID, reportID: 'rPrev'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${NEXT_ID}`]: {transactionID: NEXT_ID, reportID: 'rNext'},
            };
            // No parent report present -> not a one-transaction report, so resolution uses the descriptor.
            mockState.siblingDescriptors = {
                [PREV_ID]: {reportID: 'rPrev'},
                [NEXT_ID]: {reportID: 'rNext'},
            };
        });

        it('navigates next to the descriptor-resolved reportID', () => {
            jest.mocked(getReportIDToOpenForExpense).mockReturnValue('descNext');
            renderNavigation();

            press('next-button');

            expect(getReportIDToOpenForExpense).toHaveBeenCalled();
            expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({reportID: 'descNext', anchorTransactionID: NEXT_ID}));
        });

        it('navigates previous to the descriptor-resolved reportID', () => {
            jest.mocked(getReportIDToOpenForExpense).mockReturnValue('descPrev');
            renderNavigation();

            press('prev-button');

            expect(getReportIDToOpenForExpense).toHaveBeenCalled();
            expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({reportID: 'descPrev', anchorTransactionID: PREV_ID}));
        });

        it('uses the thread ID added to the Insights snapshot after the carousel was seeded', () => {
            // Given a pending card expense whose thread was created after Insights built its descriptors.
            const reportID = CONST.REPORT.UNREPORTED_REPORT_ID;
            const transaction = {transactionID: NEXT_ID, reportID, status: CONST.TRANSACTION.STATUS.PENDING};
            const transactionThreadReportID = 'card-expense-thread';
            const searchSnapshotHash = 67890;
            mockState.snapshotHash = String(searchSnapshotHash);
            mockState.snapshot = {data: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${NEXT_ID}`]: {...transaction, transactionThreadReportID}}};
            mockState.siblingDescriptors = {[NEXT_ID]: {reportID, transaction, searchSnapshotHash}};
            jest.mocked(getReportIDToOpenForExpense).mockReturnValue(transactionThreadReportID);
            renderNavigation();

            // When the user pages to the pending expense.
            press('next-button');

            // Then the resolver sees the existing thread so it can reopen it.
            expect(getReportIDToOpenForExpense).toHaveBeenCalledWith(expect.objectContaining({transaction: {...transaction, transactionThreadReportID}}), expect.anything());
            expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({reportID: transactionThreadReportID, anchorTransactionID: NEXT_ID}));
        });

        it("opens a single-expense sibling's report from a report in the table view before any expense loads", () => {
            // Given Home opened the current expense's report in the table view before the expenses loaded, so only the
            // descriptors know the expenses and that their reports hold one expense each
            mockSingleExpenseReportView.shouldUseSingleExpenseTableView = true;
            mockRouteReportID.value = 'rCur';
            mockState.transactionsCollection = {};
            mockState.siblingDescriptors = {
                [CURRENT_ID]: {reportID: 'rCur', transaction: {transactionID: CURRENT_ID, reportID: 'rCur'}, report: {reportID: 'rCur', transactionCount: 1}},
                [NEXT_ID]: {reportID: 'rNext', transaction: {transactionID: NEXT_ID, reportID: 'rNext'}, report: {reportID: 'rNext', transactionCount: 1}},
            };
            jest.mocked(getReportIDToOpenForExpense).mockReturnValue('threadNext');
            renderNavigation();

            // When the next arrow is pressed
            press('next-button');

            // Then the sibling's report opens in the table view too, instead of the thread its descriptor resolves to
            expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({reportID: 'rNext', anchorTransactionID: NEXT_ID}));
        });
    });

    it('does not render navigation when there are fewer than two transactions', () => {
        mockState.transactionIDsList = [CURRENT_ID];

        renderNavigation();

        expect(screen.queryByTestId('next-button')).toBeNull();
    });

    /**
     * The carousel list is a snapshot of what another screen was showing when it seeded it, and it goes stale.
     * Validating it here is what keeps the counter and the arrows agreeing with what the user can actually reach.
     */
    describe('validates the seeded list against live transaction data', () => {
        const counterFor = (current: number, total: number) => `common.currentOfTotal:${JSON.stringify({current, total})}`;

        it('counts every sibling when they are all still live', () => {
            mockState.transactionsCollection = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${CURRENT_ID}`]: {transactionID: CURRENT_ID, reportID: 'rCur'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${PREV_ID}`]: {transactionID: PREV_ID, reportID: 'rPrev'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${NEXT_ID}`]: {transactionID: NEXT_ID, reportID: 'rNext'},
            };

            renderNavigation();

            expect(screen.getByText(counterFor(2, 3))).toBeTruthy();
        });

        // Regression guard for https://github.com/Expensify/App/issues/99617 (the counter kept counting a deleted
        // expense) and https://github.com/Expensify/App/issues/99614 (its arrow led to a "not here" page).
        it('drops a sibling that is queued for deletion', () => {
            mockState.transactionsCollection = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${CURRENT_ID}`]: {transactionID: CURRENT_ID, reportID: 'rCur'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${PREV_ID}`]: {transactionID: PREV_ID, reportID: 'rPrev'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${NEXT_ID}`]: {
                    transactionID: NEXT_ID,
                    reportID: 'rNext',
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                },
            };

            renderNavigation();

            expect(screen.getByText(counterFor(2, 2))).toBeTruthy();
            // The deleted expense is no longer reachable: it was the last entry, so there is nothing after it.
            expectArrowDisabled('next-button', true);
            press('next-button');
            expect(Navigation.setParams).not.toHaveBeenCalled();
        });

        it('drops a sibling that has already been deleted', () => {
            mockState.transactionsCollection = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${CURRENT_ID}`]: {transactionID: CURRENT_ID, reportID: 'rCur'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${PREV_ID}`]: {transactionID: PREV_ID, reportID: CONST.REPORT.TRASH_REPORT_ID},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${NEXT_ID}`]: {transactionID: NEXT_ID, reportID: 'rNext'},
            };

            renderNavigation();

            expect(screen.getByText(counterFor(1, 2))).toBeTruthy();
            expectArrowDisabled('prev-button', true);
            press('prev-button');
            expect(Navigation.setParams).not.toHaveBeenCalled();
        });

        // Regression guard for https://github.com/Expensify/App/issues/104307: splitting moves the original expense to the
        // hidden split report, and its arrow led to a "not here" page.
        it('drops a sibling that was split', () => {
            // Given a seeded list whose previous sibling is a split original, moved to the hidden split report
            mockState.transactionsCollection = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${CURRENT_ID}`]: {transactionID: CURRENT_ID, reportID: 'rCur'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${PREV_ID}`]: {transactionID: PREV_ID, reportID: CONST.REPORT.SPLIT_REPORT_ID},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${NEXT_ID}`]: {transactionID: NEXT_ID, reportID: 'rNext'},
            };

            // When the navigation renders
            renderNavigation();

            // Then the split original isn't counted and its arrow can't open it, since there is no page for it
            expect(screen.getByText(counterFor(1, 2))).toBeTruthy();
            expectArrowDisabled('prev-button', true);
            press('prev-button');
            expect(Navigation.setParams).not.toHaveBeenCalled();
        });

        // The other half of that rule, and the regression guard that matters: a confirmed delete SETs
        // `transactions_<id>` to null, so once the collection has loaded, absence means the expense is gone. Keeping
        // it would re-admit a deleted expense one network round-trip after the optimistic delete dropped it, which is
        // https://github.com/Expensify/App/issues/99617 and https://github.com/Expensify/App/issues/99614 again.
        it('drops siblings that are absent once the transaction collection has loaded', () => {
            mockState.transactionsCollection = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${CURRENT_ID}`]: {transactionID: CURRENT_ID, reportID: 'rCur'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${PREV_ID}`]: {transactionID: PREV_ID, reportID: 'rPrev'},
            };

            renderNavigation();

            expect(screen.getByText(counterFor(2, 2))).toBeTruthy();
            // An arrow that leads nowhere must not be pressable in the first place: deriving the disabled state from
            // list position alone left it enabled, and the press then bailed silently with no spinner and no error.
            expectArrowDisabled('next-button', true);
            press('next-button');
            expect(Navigation.setParams).not.toHaveBeenCalled();
        });

        // Siblings seeded by a snapshot-backed flow (Home "Recently added") carry a descriptor precisely because
        // they may never reach the live collection, so their absence there is expected rather than a deletion.
        it('keeps descriptor-backed siblings that are absent from the collection', () => {
            mockState.transactionsCollection = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${CURRENT_ID}`]: {transactionID: CURRENT_ID, reportID: 'rCur'},
            };
            mockState.siblingDescriptors = {
                [PREV_ID]: {reportID: 'rPrev', transaction: {transactionID: PREV_ID}},
                [NEXT_ID]: {reportID: 'rNext', transaction: {transactionID: NEXT_ID}},
            };

            renderNavigation();

            expect(screen.getByText(counterFor(2, 3))).toBeTruthy();
        });

        // Regression guard for https://github.com/Expensify/App/issues/99616: after backing out of a report, the
        // report's list was left driving a thread that was never part of it, so the thread showed a foreign "x of y".
        it('renders nothing when the current expense is not one of the siblings', () => {
            mockState.transactionIDsList = [PREV_ID, NEXT_ID];

            renderNavigation();

            expect(screen.queryByTestId('next-button')).toBeNull();
            expect(screen.queryByTestId('prev-button')).toBeNull();
        });
    });

    /**
     * Regression guard for https://github.com/Expensify/App/issues/99611: paying, approving or rejecting an expense
     * produces further IOU actions carrying the same IOUTransactionID, each with its own thread. Paging onto one of
     * those opens a system message ("marked as paid") instead of the expense.
     */
    describe('ignores IOU actions that did not create the expense', () => {
        const makePayAction = (transactionID: string, {childReportID, reportID}: {childReportID: string; reportID: string}) => ({
            reportActionID: `pay_${transactionID}`,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            originalMessage: {IOUTransactionID: transactionID, type: CONST.IOU.REPORT_ACTION_TYPE.PAY},
            childReportID,
            reportID,
        });

        beforeEach(() => {
            mockState.transactionsCollection = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${CURRENT_ID}`]: {transactionID: CURRENT_ID, reportID: 'rCur'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${PREV_ID}`]: {transactionID: PREV_ID, reportID: 'rPrev'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${NEXT_ID}`]: {transactionID: NEXT_ID, reportID: 'rNext'},
            };
            mockState.reportsCollection = {
                [`${ONYXKEYS.COLLECTION.REPORT}rNext`]: {reportID: 'rNext', transactionCount: 2},
            };
        });

        it('prefers the expense-creating action over the pay action on the same transaction', () => {
            mockState.reportActionsCollection = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}rNext`]: {
                    payNext: makePayAction(NEXT_ID, {childReportID: 'payThreadNext', reportID: 'rNext'}),
                    actionNext: makeIOUAction(NEXT_ID, {childReportID: 'threadNext', reportID: 'rNext'}),
                },
            };

            renderNavigation();

            press('next-button');

            expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({reportID: 'threadNext', anchorTransactionID: NEXT_ID}));
        });

        it('does not open the pay action thread when it is the only action on the transaction', () => {
            jest.mocked(getReportIDToOpenForExpense).mockReturnValue('rNext');
            mockState.reportActionsCollection = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}rNext`]: {payNext: makePayAction(NEXT_ID, {childReportID: 'payThreadNext', reportID: 'rNext'})},
            };

            renderNavigation();

            press('next-button');

            expect(Navigation.setParams).not.toHaveBeenCalledWith(expect.objectContaining({reportID: 'payThreadNext'}));
            expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({reportID: 'rNext', anchorTransactionID: NEXT_ID}));
        });
    });

    /**
     * Regression guard for https://github.com/Expensify/App/issues/99612: an unreported (self-DM) sibling used to
     * fall through with no resolved target, and the resulting navigation dumped the user in their self-DM.
     */
    it('stays put rather than navigating to the unreported placeholder report', () => {
        jest.mocked(getReportIDToOpenForExpense).mockReturnValue(CONST.REPORT.UNREPORTED_REPORT_ID);
        mockState.transactionsCollection = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${CURRENT_ID}`]: {transactionID: CURRENT_ID, reportID: 'rCur'},
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${PREV_ID}`]: {transactionID: PREV_ID, reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${NEXT_ID}`]: {transactionID: NEXT_ID, reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
        };

        renderNavigation();

        press('next-button');

        expect(Navigation.setParams).not.toHaveBeenCalled();
        expect(mockMarkReportRHPWidth).not.toHaveBeenCalled();
    });

    /**
     * An unreported (self-DM) sibling is the one case the transaction alone doesn't make resolvable: report "0" is
     * neither a report to open nor one whose actions can be fetched, so without its IOU action the arrow has
     * nowhere to go. It used to stay enabled and bail silently on press.
     */
    describe('unreported (self-DM) siblings', () => {
        beforeEach(() => {
            mockState.transactionsCollection = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${CURRENT_ID}`]: {transactionID: CURRENT_ID, reportID: 'rCur'},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${PREV_ID}`]: {transactionID: PREV_ID, reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${NEXT_ID}`]: {transactionID: NEXT_ID, reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
            };
        });

        it('disables the arrow when the sibling has no IOU action to resolve or create a thread from', () => {
            renderNavigation();

            expectArrowDisabled('next-button', true);
            expectArrowDisabled('prev-button', true);
        });

        it('keeps the arrow enabled and creates the thread once the IOU action is known', () => {
            // The self-DM's actions, as the search snapshot carries them. The action has no childReportID, so the
            // shared resolver creates the thread rather than leaving the press with report "0" and no target.
            mockState.snapshotHash = 'hash1';
            mockState.snapshot = {
                data: {
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}selfDM`]: {
                        [`action_${NEXT_ID}`]: makeIOUAction(NEXT_ID, {reportID: 'selfDM'}),
                    },
                },
            };
            jest.mocked(getReportIDToOpenForExpense).mockReturnValue('created-self-dm-thread');

            renderNavigation();

            expectArrowDisabled('next-button', false);
            expectArrowDisabled('prev-button', true);

            press('next-button');

            expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({reportID: 'created-self-dm-thread', anchorTransactionID: NEXT_ID}));
        });
    });

    describe('clearing the carousel on unmount', () => {
        const setFocusedRoute = (name: string) => {
            mockGetRootState.mockReturnValue(makeRootState(name));
        };

        // Unmounting onto one of these means we're still inside the expense-navigation flow, and a screen lower in
        // the RHP stack may still depend on the carousel. In particular, opening the parent report from the
        // subtitle link pushes an EXPENSE_REPORT / SEARCH_MONEY_REQUEST_REPORT RHP on top of the transaction
        // thread, so backing out of an expense onto it must not wipe the underlying thread's carousel (#90366).
        it.each([
            ['SEARCH_REPORT', SCREENS.RIGHT_MODAL.SEARCH_REPORT],
            ['SEARCH_MONEY_REQUEST_REPORT', SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT],
            ['EXPENSE_REPORT', SCREENS.RIGHT_MODAL.EXPENSE_REPORT],
            ['TRANSACTION_DUPLICATE.DYNAMIC_REVIEW', SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_REVIEW],
        ])('keeps the active transaction IDs when unmounting onto %s', (_label, screenName) => {
            setFocusedRoute(screenName);

            renderNavigation().unmount();

            expect(clearActiveTransactionIDs).not.toHaveBeenCalled();
        });

        it('clears the active transaction IDs when unmounting onto an unrelated screen', () => {
            setFocusedRoute(SCREENS.SEARCH.ROOT);

            renderNavigation().unmount();

            expect(clearActiveTransactionIDs).toHaveBeenCalled();
        });
    });
});
