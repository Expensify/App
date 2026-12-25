/* eslint-disable @typescript-eslint/naming-convention */
import {fireEvent, render, screen} from '@testing-library/react-native';

import FSClassView from '@components/FSClassView';
import MentionUserRenderer from '@components/HTMLEngineProvider/HTMLRenderers/MentionUserRenderer';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {ShowContextMenuActionsContext, ShowContextMenuStateContext} from '@components/ShowContextMenuContext';
import type {WithCurrentUserPersonalDetailsProps} from '@components/withCurrentUserPersonalDetails';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';

import {showContextMenu} from '@pages/inbox/report/ContextMenu/ReportActionContextMenu';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {PersonalDetails, Report, ReportAction} from '@src/types/onyx';

import type {CustomRendererProps, TPhrasing, TText} from '@native-html/render';
import type {ComponentProps, ComponentType, ReactNode} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import {translateLocal} from '../utils/TestHelper';

type MockMentionUserRendererProps = WithCurrentUserPersonalDetailsProps & CustomRendererProps<TText | TPhrasing>;

// Mock Navigation to avoid actual navigation calls
jest.mock('@libs/Navigation/Navigation', () => ({
    getActiveRoute: jest.fn(),
    getReportRHPActiveRoute: jest.fn(),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    navigate: jest.fn(),
}));

const MOCK_BASE_ROUTE = 'r/123';

// Mock showContextMenu to verify it's called with correct parameters
jest.mock('@pages/inbox/report/ContextMenu/ReportActionContextMenu', () => ({
    showContextMenu: jest.fn(),
}));

// Simplify @native-html/render children renderer to just echo the provided data
jest.mock('@native-html/render', () => {
    const ReactModule = jest.requireActual<typeof React>('react');
    const {Text: TextComponent} = jest.requireActual<{Text: React.ComponentType}>('react-native');
    return {
        TNodeChildrenRenderer: ({tnode}: {tnode?: {data?: string}}) => ReactModule.createElement(TextComponent, null, tnode?.data ?? ''),
    };
});

// Provide current user details via HOC mock
jest.mock('@components/withCurrentUserPersonalDetails', () => {
    const withCurrentUserPersonalDetailsMock = (Component: ComponentType<MockMentionUserRendererProps>) => {
        function WrappedComponent(props: Omit<MockMentionUserRendererProps, keyof WithCurrentUserPersonalDetailsProps>) {
            return (
                <Component
                    {...props}
                    currentUserPersonalDetails={{
                        accountID: 1,
                        login: 'current@example.com',
                        displayName: 'Current user',
                    }}
                />
            );
        }
        return WrappedComponent;
    };
    return withCurrentUserPersonalDetailsMock;
});

jest.mock('@libs/PersonalDetailsUtils', () => {
    const actualModule = jest.requireActual<Record<string, unknown>>('@libs/PersonalDetailsUtils');
    return {
        ...actualModule,
        getShortMentionIfFound: (mentionOrName: string, _accountID?: string, currentUser?: {login?: string}, login?: string) => {
            const target = login ?? mentionOrName;
            if (!target) {
                return '';
            }
            // Keep SMS domain as is here, the component will format it later
            if (target.endsWith('@expensify.sms')) {
                return target;
            }
            const [local, domain] = target.split('@');
            const currentDomain = currentUser?.login?.split('@')?.[1] ?? '';
            if (!domain) {
                return target;
            }
            return domain === currentDomain ? local : target;
        },
    };
});

// Mock Onyx hook used by the component to return configurable personal details
let mockPersonalDetails: Record<number, Partial<PersonalDetails>> = {};
jest.mock('@hooks/useOnyx', () => {
    const onyxModule = jest.requireActual<{default: {PERSONAL_DETAILS_LIST: string}}>('../../src/ONYXKEYS');

    // Second tuple element is the Onyx result metadata. LocaleContextProvider passes it to
    // isLoadingOnyxValue, so it must be a real metadata object rather than undefined.
    const loadedMetadata = {status: 'loaded'};
    return (key: string) => {
        if (key === onyxModule.default.PERSONAL_DETAILS_LIST) {
            return [mockPersonalDetails, loadedMetadata];
        }
        return [undefined, loadedMetadata];
    };
});

jest.mock('@hooks/usePersonalDetails', () => ({
    ...jest.requireActual<Record<string, unknown>>('@hooks/usePersonalDetails'),
    useAllPersonalDetailsWithoutSnapshots: (selector: (personalDetails: typeof mockPersonalDetails) => unknown) => [selector(mockPersonalDetails), {status: 'loaded'}],
}));

jest.mock('@libs/Log', () => ({
    info: jest.fn(),
}));

type ContextMenuStateOverrides = {
    report?: Report;
    action?: ReportAction;
    originalReportID?: string;
    isDisabled?: boolean;
    shouldDisplayContextMenu?: boolean;
};

function withProvider(children: ReactNode, overrides: ContextMenuStateOverrides = {}) {
    return (
        <OnyxListItemProvider>
            <LocaleContextProvider>
                <ShowContextMenuStateContext.Provider
                    value={{
                        anchor: null,
                        report: overrides.report,
                        action: overrides.action,
                        isDisabled: overrides.isDisabled ?? true,
                        shouldDisplayContextMenu: overrides.shouldDisplayContextMenu ?? false,
                        originalReportID: overrides.originalReportID,
                    }}
                >
                    <ShowContextMenuActionsContext.Provider
                        value={{
                            onShowContextMenu: (fn: () => void) => fn(),
                            checkIfContextMenuActive: () => false,
                        }}
                    >
                        {children}
                    </ShowContextMenuActionsContext.Provider>
                </ShowContextMenuStateContext.Provider>
            </LocaleContextProvider>
        </OnyxListItemProvider>
    );
}

function renderMention(props: {tnode: ComponentProps<typeof MentionUserRenderer>['tnode']; style?: ComponentProps<typeof MentionUserRenderer>['style']; isMasked?: boolean}) {
    const mentionProps = createMock<ComponentProps<typeof MentionUserRenderer>>({
        tnode: props.tnode,
        TDefaultRenderer: () => null,
        style: props.style ?? {},
    });
    const mention = <MentionUserRenderer {...mentionProps} />;
    return render(withProvider(props.isMasked ? <FSClassView forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>{mention}</FSClassView> : mention));
}

// Helper to build a minimal tnode-like object used by the component
function buildTNode({accountID, data}: {accountID?: string; data?: string}): TText {
    // cspell:disable-next-line
    return createMock<TText>({attributes: {accountid: accountID}, data});
}

describe('MentionUserRenderer', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(() => {
        mockPersonalDetails = {};
        IntlStore.load(CONST.LOCALES.DEFAULT);
        jest.clearAllMocks();
        jest.mocked(Navigation.getActiveRoute).mockReturnValue(MOCK_BASE_ROUTE);
        jest.mocked(Navigation.getReportRHPActiveRoute).mockReturnValue(MOCK_BASE_ROUTE);
    });

    test('renders phone number (not displayName) when user has phone login', () => {
        mockPersonalDetails = {
            101: {login: '+15005550006', displayName: 'John Doe'},
        };
        const tnode = buildTNode({accountID: '101'});
        renderMention({tnode});
        expect(screen.getByText('@+15005550006')).toBeVisible();
        expect(screen.queryByText('John Doe')).not.toBeVisible();
    });

    test('renders email mention when user has email login', () => {
        mockPersonalDetails = {
            102: {login: 'alex@other.com', displayName: 'Alex Johnson'},
        };
        const tnode = buildTNode({accountID: '102'});
        renderMention({tnode});
        expect(screen.getByText('@alex@other.com')).toBeVisible();
    });

    test('falls back to mention text when accountID not found in personal details', () => {
        mockPersonalDetails = {};
        const tnode = buildTNode({accountID: '999', data: '@user@test.com'});
        renderMention({tnode});
        expect(screen.getByText('@user@test.com')).toBeVisible();
    });

    test('renders short mention (local part only) for same domain emails', () => {
        const tnode = buildTNode({data: '@john@example.com'});
        renderMention({tnode});
        expect(screen.getByText('@john')).toBeVisible();
    });

    test('renders full email for different domain mentions', () => {
        const tnode = buildTNode({data: '@alex@other.com'});
        renderMention({tnode});
        expect(screen.getByText('@alex@other.com')).toBeVisible();
    });

    test('formats phone number for phone number mentions', () => {
        const tnode = buildTNode({data: '@+12018675309@expensify.sms'});
        renderMention({tnode});
        expect(screen.getByText('@(201) 867-5309')).toBeVisible();
        expect(screen.queryByText('expensify.sms')).not.toBeVisible();
    });

    test('names the mention by the text it shows', () => {
        // Given a mention of a user whose login is a phone number
        mockPersonalDetails = {
            104: {login: '+15005550006', displayName: 'John Doe'},
        };

        // When it renders outside a masked view
        renderMention({tnode: buildTNode({accountID: '104'})});

        // Then screen readers read the shown mention instead of the profile route behind it
        expect(screen.getByLabelText('@+15005550006')).toBeVisible();
    });

    test('leaves the mention unlabeled inside a masked view', () => {
        // Given the same mention
        mockPersonalDetails = {
            105: {login: '+15005550006', displayName: 'John Doe'},
        };

        // When it renders inside a masked view, where FullStory masks the text but records attributes as they are
        renderMention({tnode: buildTNode({accountID: '105'}), isMasked: true});

        // Then the label is empty, so the phone number stays out of the recording and screen readers read the shown text instead
        expect(screen.queryByLabelText('@+15005550006')).toBeNull();
        expect(screen.getByText('@+15005550006')).toBeVisible();
    });

    test('renders null when neither accountID nor mention data is provided', () => {
        const tnode = buildTNode({});
        const {toJSON} = renderMention({tnode});
        expect(toJSON()).toBeNull();
    });

    test('renders @Hidden when accountID not found in personal details and mention data not provided', () => {
        mockPersonalDetails = {};
        const tnode = buildTNode({accountID: '203'});
        renderMention({tnode});
        expect(screen.getByText(`@${translateLocal('common.hidden')}`)).toBeVisible();
    });

    test('navigates to user profile when pressed with accountID', () => {
        mockPersonalDetails = {
            103: {login: 'john@example.com', displayName: 'John Doe'},
        };
        const tnode = buildTNode({accountID: '103'});
        renderMention({tnode});
        const mention = screen.getByTestId('mention-user');
        fireEvent(mention, 'press', {preventDefault: jest.fn()});
        expect(Navigation.navigate).toHaveBeenCalledWith(createDynamicRoute(DYNAMIC_ROUTES.PROFILE.getRoute(103), MOCK_BASE_ROUTE));
    });

    test('navigates with mention text as fallback when no accountID', () => {
        const tnode = buildTNode({data: '@user@test.com'});
        renderMention({tnode});
        const mention = screen.getByTestId('mention-user');
        fireEvent(mention, 'press', {preventDefault: jest.fn()});
        expect(Navigation.navigate).toHaveBeenCalled();
        const firstCallArgs = jest.mocked(Navigation.navigate).mock.calls.at(0);
        if (!firstCallArgs) {
            throw new Error('Expected Navigation.navigate to have a call');
        }
        expect(firstCallArgs[0]).toContain('login=user%40test.com');
    });

    test('renders short form for self-mention (Current user)', () => {
        mockPersonalDetails = {
            1: {login: 'current@example.com', displayName: 'Current user'},
        };
        const tnode = buildTNode({accountID: '1'});
        renderMention({tnode});
        expect(screen.getByText('@current')).toBeVisible();
        // Verify navigation to own profile works
        const mention = screen.getByTestId('mention-user');
        fireEvent(mention, 'press', {preventDefault: jest.fn()});
        expect(Navigation.navigate).toHaveBeenCalledWith(createDynamicRoute(DYNAMIC_ROUTES.PROFILE.getRoute(1), MOCK_BASE_ROUTE));
    });

    test('uses displayName when login is empty', () => {
        mockPersonalDetails = {
            201: {login: '', displayName: 'Fallback Name'},
        };
        const tnode = buildTNode({accountID: '201'});
        renderMention({tnode});
        // When login is empty, getShortMentionIfFound returns empty string
        // The component shows @ with empty displayText
        expect(screen.getByText('@')).toBeVisible();
    });

    test('renders full email when mention domain differs from current user', () => {
        mockPersonalDetails = {
            202: {login: 'user@test.com', displayName: 'Test User'},
        };
        const tnode = buildTNode({accountID: '202'});
        renderMention({tnode});
        expect(screen.getByText('@user@test.com')).toBeVisible();
    });

    test('passes originalReportID to showContextMenu on long press', () => {
        // Given a MentionUserRenderer with originalReportID in context
        const mockReportID = '12345';
        const mockOriginalReportID = '67890';
        const mockReportActionID = 'action123';
        const mockReport = createMock<Report>({reportID: mockReportID});
        const mockAction = createMock<ReportAction>({reportActionID: mockReportActionID});

        mockPersonalDetails = {
            301: {login: 'test@example.com', displayName: 'Test User'},
        };
        const tnode = buildTNode({accountID: '301'});
        const mentionProps = createMock<ComponentProps<typeof MentionUserRenderer>>({
            tnode,
            TDefaultRenderer: () => null,
            style: {},
        });

        render(
            withProvider(<MentionUserRenderer {...mentionProps} />, {
                report: mockReport,
                action: mockAction,
                originalReportID: mockOriginalReportID,
                isDisabled: false,
                shouldDisplayContextMenu: true,
            }),
        );

        // When the user long presses the mention
        const mention = screen.getByTestId('mention-user');
        fireEvent(mention, 'longPress', {});

        // Then showContextMenu should be called with the originalReportID
        expect(showContextMenu).toHaveBeenCalledWith(
            expect.objectContaining({
                report: expect.objectContaining({
                    reportID: mockReportID,
                    originalReportID: mockOriginalReportID,
                }),
            }),
        );
    });
});
