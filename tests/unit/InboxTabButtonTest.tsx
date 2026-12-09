import {fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import InboxTabButton from '@components/Navigation/NavigationTabBar/InboxTabButton';
import NAVIGATION_TABS from '@components/Navigation/NavigationTabBar/NAVIGATION_TABS';

import NAVIGATORS from '@src/NAVIGATORS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import type {ComponentType, ReactNode} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

const mockDispatch = jest.fn();
const mockNavigate = jest.fn();
const mockStartOpenReportSpan = jest.fn();
const mockStartSpan = jest.fn();
const mockSetSpanAttribute = jest.fn();
const mockFindLastAccessedReport = jest.fn();
let multiGetSpy: jest.SpyInstance;

type MockReportEntry = {reportID: string; isOwnPolicyExpenseChat?: boolean} | undefined;

let mockOnyxEntry: MockReportEntry = {reportID: '123'};
let mockRootState: unknown;
let mockLastRoute: {params: {reportID: string}} | undefined = {params: {reportID: '123'}};

type PressableProps = {
    accessibilityLabel: string;
    children: ReactNode | ((state: {hovered: boolean}) => ReactNode);
    onPress: () => void;
};

type ReactActual = {
    createElement: typeof React.createElement;
};

type ReactNativeActual = {
    View: ComponentType<{accessibilityLabel: string; onPress: () => void; testID: string}>;
};

jest.mock('@components/Pressable', () => {
    const {createElement} = jest.requireActual<ReactActual>('react');
    const {View} = jest.requireActual<ReactNativeActual>('react-native');

    return {
        PressableWithFeedback: ({accessibilityLabel, onPress}: PressableProps) =>
            createElement(View, {
                accessibilityLabel,
                onPress,
                testID: 'inbox-tab-button',
            }),
    };
});

jest.mock('@components/Navigation/NavigationTabBar/TabBarItem', () => () => null);
jest.mock('@components/Navigation/NavigationTabBar/getLastRoute', () => () => mockLastRoute);
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({Inbox: 'inbox-icon'})}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useSidebarOrderedReports', () => ({useChatTabBrickRoad: () => undefined}));
jest.mock('@hooks/useTheme', () => () => ({danger: 'danger', iconSuccessFill: 'success'}));
jest.mock('@hooks/useThemeStyles', () => () => ({
    flex1: {},
    leftNavigationTabBarItem: {},
    navigationTabBarItem: {},
    navigationTabBarItemHovered: {},
}));

jest.mock('@hooks/useRootNavigationState', () => (selector: (state: unknown) => unknown) => selector(mockRootState));

jest.mock('@hooks/useOnyx', () => (_key: string, options?: {selector?: (entry: MockReportEntry) => unknown}) => {
    return [options?.selector ? options.selector(mockOnyxEntry) : mockOnyxEntry];
});

jest.mock('@libs/Navigation/navigationRef', () => ({
    __esModule: true,
    default: {
        dispatch: (action: unknown) => {
            mockDispatch(action);
        },
        getRootState: () => mockRootState,
    },
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        navigate: (route: string) => {
            mockNavigate(route);
        },
    },
    startOpenReportSpan: (route: string) => {
        mockStartOpenReportSpan(route);
    },
}));

jest.mock('@libs/ReportUtils', () => ({
    findLastAccessedReport: (...args: unknown[]) => mockFindLastAccessedReport(...args) as unknown,
}));

jest.mock('@libs/telemetry/activeSpans', () => ({
    startSpan: (...args: unknown[]) => {
        mockStartSpan(...args);
        return undefined;
    },
    getSpan: () => ({setAttribute: mockSetSpanAttribute}),
}));

function buildRootState(preloadedRouteKeys: string[] = [], mounted = true) {
    return {
        key: 'root-state',
        index: 0,
        routes: [
            {
                key: 'tab-route',
                name: NAVIGATORS.TAB_NAVIGATOR,
                state: {
                    key: 'tab-state',
                    index: 0,
                    preloadedRouteKeys,
                    routes: [
                        {
                            key: 'reports-route',
                            name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR,
                            state: mounted
                                ? {
                                      key: 'reports-state',
                                      index: 1,
                                      routes: [
                                          {key: 'inbox-route', name: SCREENS.INBOX},
                                          {key: 'report-route', name: SCREENS.REPORT, params: {reportID: '123'}},
                                      ],
                                  }
                                : undefined,
                        },
                    ],
                },
            },
        ],
    };
}

describe('InboxTabButton', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockOnyxEntry = {reportID: '123'};
        mockRootState = buildRootState();
        mockLastRoute = {params: {reportID: '123'}};
        mockFindLastAccessedReport.mockReturnValue({reportID: '456'});
        multiGetSpy = jest.spyOn(Onyx, 'multiGet').mockResolvedValue([{}, undefined, {}]);
    });

    it('starts ManualOpenReport and requests defer on the first report jump', () => {
        render(
            <InboxTabButton
                selectedTab={NAVIGATION_TABS.HOME}
                isWideLayout
            />,
        );

        fireEvent.press(screen.getByTestId('inbox-tab-button'));

        expect(mockStartOpenReportSpan).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute('123'));
        expect(mockDispatch).toHaveBeenCalledWith(
            expect.objectContaining({
                target: 'tab-state',
                payload: expect.objectContaining({
                    params: expect.objectContaining({
                        shouldDeferInitialReportActions: true,
                        params: expect.objectContaining({
                            reportID: '123',
                        }),
                        screen: SCREENS.REPORT,
                    }),
                }),
            }),
        );
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockSetSpanAttribute).toHaveBeenCalledWith('waited_on_open_report', true);
    });

    it('reuses the preloaded report on the first tap without restarting its open-report span', () => {
        mockRootState = buildRootState(['reports-route']);

        render(
            <InboxTabButton
                selectedTab={NAVIGATION_TABS.HOME}
                isWideLayout
            />,
        );

        fireEvent.press(screen.getByTestId('inbox-tab-button'));

        // The preloaded list already laid out, so nothing would close a span started here.
        expect(mockStartOpenReportSpan).not.toHaveBeenCalled();
        expect(mockDispatch).toHaveBeenCalledWith(
            expect.objectContaining({
                target: 'tab-state',
                payload: {
                    name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR,
                },
            }),
        );
        expect(mockSetSpanAttribute).toHaveBeenCalledWith('waited_on_open_report', true);
    });

    // A stale preloadedRouteKeys entry outlives the report route when the TAB_NAVIGATOR remounts, and the report
    // actions must still be deferred because nothing is warm to reuse.
    it('keeps deferring report actions when the Reports route is marked preloaded but never mounted', () => {
        mockRootState = buildRootState(['reports-route'], false);

        render(
            <InboxTabButton
                selectedTab={NAVIGATION_TABS.HOME}
                isWideLayout
            />,
        );

        fireEvent.press(screen.getByTestId('inbox-tab-button'));

        expect(mockDispatch).toHaveBeenCalledWith(
            expect.objectContaining({
                target: 'tab-state',
                payload: expect.objectContaining({
                    params: expect.objectContaining({
                        shouldDeferInitialReportActions: true,
                        params: expect.objectContaining({
                            reportID: '123',
                        }),
                        screen: SCREENS.REPORT,
                    }),
                }),
            }),
        );
    });

    it('reuses the report without a span or nested params after Inbox was visited', () => {
        const {rerender} = render(
            <InboxTabButton
                selectedTab={NAVIGATION_TABS.HOME}
                isWideLayout
            />,
        );
        rerender(
            <InboxTabButton
                selectedTab={NAVIGATION_TABS.INBOX}
                isWideLayout
            />,
        );
        rerender(
            <InboxTabButton
                selectedTab={NAVIGATION_TABS.HOME}
                isWideLayout
            />,
        );

        fireEvent.press(screen.getByTestId('inbox-tab-button'));

        expect(mockStartOpenReportSpan).not.toHaveBeenCalled();
        expect(mockDispatch).toHaveBeenCalledWith(
            expect.objectContaining({
                target: 'tab-state',
                payload: {
                    name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR,
                },
            }),
        );
        expect(mockSetSpanAttribute).not.toHaveBeenCalled();
    });

    it('requests initial report actions defer when no previous report route exists', () => {
        mockOnyxEntry = undefined;
        mockLastRoute = undefined;

        render(
            <InboxTabButton
                selectedTab={NAVIGATION_TABS.HOME}
                isWideLayout
            />,
        );

        fireEvent.press(screen.getByTestId('inbox-tab-button'));

        expect(mockDispatch).toHaveBeenCalledWith(
            expect.objectContaining({
                target: 'tab-state',
                payload: expect.objectContaining({
                    name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR,
                    params: {
                        shouldDeferInitialReportActions: true,
                    },
                }),
            }),
        );
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockStartOpenReportSpan).not.toHaveBeenCalled();
    });

    it('navigates to Inbox when the previous report no longer exists', () => {
        mockOnyxEntry = undefined;

        render(
            <InboxTabButton
                selectedTab={NAVIGATION_TABS.HOME}
                isWideLayout
            />,
        );

        fireEvent.press(screen.getByTestId('inbox-tab-button'));

        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.INBOX);
        expect(mockDispatch).not.toHaveBeenCalled();
        expect(mockStartOpenReportSpan).not.toHaveBeenCalled();
    });

    it('opens the last accessed report in the preloaded tab when its report left Onyx', async () => {
        // Given a preloaded Reports tab whose report left Onyx while the tab was frozen
        mockOnyxEntry = undefined;
        mockRootState = buildRootState(['reports-route']);

        render(
            <InboxTabButton
                selectedTab={NAVIGATION_TABS.HOME}
                isWideLayout
            />,
        );

        // When the user taps Inbox
        fireEvent.press(screen.getByTestId('inbox-tab-button'));

        // Then the route moves to the last accessed report before the reveal, so only one report opens
        await waitFor(() =>
            expect(mockDispatch).toHaveBeenCalledWith(
                expect.objectContaining({
                    target: 'tab-state',
                    payload: expect.objectContaining({
                        name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR,
                        params: {screen: SCREENS.REPORT, params: {reportID: '456'}},
                    }),
                }),
            ),
        );
        expect(mockFindLastAccessedReport).toHaveBeenCalledWith(expect.any(Boolean), undefined, false, false, '123', {}, {});
        expect(mockStartOpenReportSpan).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute('456'));
        expect(mockSetSpanAttribute).toHaveBeenCalledWith('waited_on_open_report', true);
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('navigates to Inbox when the preloaded report left Onyx and there is no other report to open', async () => {
        // Given a preloaded Reports tab whose report left Onyx and no other report to open
        mockOnyxEntry = undefined;
        mockRootState = buildRootState(['reports-route']);
        mockFindLastAccessedReport.mockReturnValue(undefined);

        render(
            <InboxTabButton
                selectedTab={NAVIGATION_TABS.HOME}
                isWideLayout
            />,
        );

        // When the user taps Inbox
        fireEvent.press(screen.getByTestId('inbox-tab-button'));

        // Then it falls back to the Inbox route, as before the change
        await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith(ROUTES.INBOX));
        expect(mockDispatch).not.toHaveBeenCalled();
        expect(mockStartOpenReportSpan).not.toHaveBeenCalled();
    });

    it('still navigates to Inbox when finding the last accessed report throws', async () => {
        // Given a preloaded Reports tab whose report left Onyx, and a lookup that throws
        mockOnyxEntry = undefined;
        mockRootState = buildRootState(['reports-route']);
        mockFindLastAccessedReport.mockImplementation(() => {
            throw new Error('bad report entry');
        });

        render(
            <InboxTabButton
                selectedTab={NAVIGATION_TABS.HOME}
                isWideLayout
            />,
        );

        // When the user taps Inbox
        fireEvent.press(screen.getByTestId('inbox-tab-button'));

        // Then the tap still lands on the Inbox route instead of doing nothing
        await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith(ROUTES.INBOX));
        expect(mockDispatch).not.toHaveBeenCalled();
    });

    it('reveals the preloaded tab as before when the missing report is the own workspace chat', () => {
        // Given a preloaded Reports tab built on the user's own workspace chat
        mockRootState = buildRootState(['reports-route']);
        mockOnyxEntry = {reportID: '123', isOwnPolicyExpenseChat: true};
        const {rerender} = render(
            <InboxTabButton
                selectedTab={NAVIGATION_TABS.HOME}
                isWideLayout
            />,
        );

        // And a delegate split wipes the chat while the user is on another tab, which re-renders the button like the Onyx update does
        mockOnyxEntry = undefined;
        rerender(
            <InboxTabButton
                selectedTab={NAVIGATION_TABS.SETTINGS}
                isWideLayout
            />,
        );

        // When the user taps Inbox
        fireEvent.press(screen.getByTestId('inbox-tab-button'));

        // Then the Inbox route reveals the tab so the chat's OpenReport restores it, with no redirect
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.INBOX);
        expect(multiGetSpy).not.toHaveBeenCalled();
        expect(mockDispatch).not.toHaveBeenCalled();
    });

    it('navigates to Inbox when the tab navigator is not ready', () => {
        mockOnyxEntry = undefined;
        mockRootState = undefined;
        mockLastRoute = undefined;

        render(
            <InboxTabButton
                selectedTab={NAVIGATION_TABS.HOME}
                isWideLayout
            />,
        );

        fireEvent.press(screen.getByTestId('inbox-tab-button'));

        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.INBOX);
        expect(mockDispatch).not.toHaveBeenCalled();
        expect(mockStartOpenReportSpan).not.toHaveBeenCalled();
    });
});
