/** Regression coverage for debug-banner space in the domain details sidebar. */
import {render, screen} from '@testing-library/react-native';

import HighlightableMenuItem from '@components/HighlightableMenuItem';
import DebugTabViewPlaceholder from '@components/Navigation/DebugTabViewPlaceholder';
import NAVIGATION_TABS from '@components/Navigation/NavigationTabBar/NAVIGATION_TABS';
import ScrollView from '@components/ScrollView';

import DomainInitialPage from '@pages/domain/DomainInitialPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Domain} from '@src/types/onyx';

import type * as ReactNavigation from '@react-navigation/native';

import React from 'react';

import createMock from '../utils/createMock';

let mockShouldUseNarrowLayout = false;
let mockDomain: Domain | undefined;
const mockDomainKey = `${ONYXKEYS.COLLECTION.DOMAIN}7777`;

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigation>('@react-navigation/native'),
    useNavigationState: () => undefined,
}));
jest.mock('@libs/actions/Domain', () => ({clearStaleAdminshipRequesterErrors: jest.fn(), openDomainPage: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({goBack: jest.fn(), dismissModal: jest.fn(), goBackToHome: jest.fn()}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 1}));
jest.mock('@hooks/useDocumentTitle', () => jest.fn());
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => new Proxy({}, {get: () => 'icon'})}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useNetwork', () => jest.fn());
jest.mock('@hooks/useOnyx', () => (key: string) => [key === mockDomainKey ? mockDomain : undefined]);
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: () => false}));
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: mockShouldUseNarrowLayout}));
jest.mock('@hooks/useSingleExecution', () => () => ({singleExecution: (callback: () => void) => callback, isExecuting: false}));
jest.mock('@hooks/useThemeStyles', () => () => ({sectionMenuItem: () => ({})}));
jest.mock('@hooks/useWaitForNavigation', () => () => (callback: () => void) => callback);
jest.mock('@components/Navigation/FlatNavigationBar/useFlatNavSidebarRowProps', () => () => () => ({}));
jest.mock('@components/Navigation/TabBarBottomContent/useTabRootScreenWrapperProps', () => () => ({}));
jest.mock('@components/Navigation/TabBarBottomContent/useTabRootScrollProps', () => () => ({}));
jest.mock('@components/Navigation/DebugTabViewPlaceholder', () => jest.fn(() => null));
jest.mock('@components/Navigation/AccountAvatarButton', () => () => null);
jest.mock('@components/SidePanel/SidePanelButton', () => () => null);
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => () => null);
jest.mock('@components/HighlightableMenuItem', () => jest.fn(() => null));
jest.mock(
    '@components/BlockingViews/FullPageNotFoundView',
    () =>
        ({children, shouldShow}: {children: React.ReactNode; shouldShow: boolean}) =>
            shouldShow ? null : children,
);
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@components/ScrollView',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);

function getPage() {
    const props = createMock<React.ComponentProps<typeof DomainInitialPage>>({route: {params: {domainAccountID: 7777}}});
    return <DomainInitialPage {...props} />;
}

describe('DomainInitialPage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockShouldUseNarrowLayout = false;
        mockDomain = {
            accountID: 7777,
            email: 'admin@example.com',
            validated: true,
            // eslint-disable-next-line hosted/naming-convention
            domain_defaultSecurityGroupID: '0',
        };
        Reflect.set(mockDomain, `${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}0`, 1);
    });

    it('reserves banner space after the menu only on wide layouts, including after resizing', () => {
        // Given an administered domain with a bottom-anchored wide debug banner

        // When the wide domain sidebar renders
        const {rerender} = render(getPage());

        // Then its reservation is a sibling after the scroll viewport, leaving SAML as the last menu row
        const scrollView = screen.UNSAFE_getByType(ScrollView);
        const placeholder = screen.UNSAFE_getByType(DebugTabViewPlaceholder);
        expect(placeholder.props.selectedTab).toBe(NAVIGATION_TABS.WORKSPACES);
        expect(placeholder.parent).toBe(scrollView.parent);
        expect(placeholder.parent?.children.indexOf(placeholder)).toBeGreaterThan(scrollView.parent?.children.indexOf(scrollView) ?? -1);
        expect(scrollView.findAll((node) => node.type === DebugTabViewPlaceholder)).toHaveLength(0);
        expect(screen.UNSAFE_getAllByType(HighlightableMenuItem).at(-1)?.props.title).toBe('domain.saml');

        // When the same sidebar becomes narrow
        mockShouldUseNarrowLayout = true;
        rerender(getPage());

        // Then no local placeholder mounts to duplicate the navigator's existing reservation
        expect(screen.UNSAFE_queryAllByType(DebugTabViewPlaceholder)).toHaveLength(0);

        // When the sidebar becomes wide again
        mockShouldUseNarrowLayout = false;
        rerender(getPage());

        // Then exactly one reservation returns
        expect(screen.UNSAFE_getAllByType(DebugTabViewPlaceholder)).toHaveLength(1);
    });

    it('does not reserve banner space when the domain is unavailable', () => {
        // Given a wide domain page without an accessible domain
        mockDomain = undefined;

        // When its not-found view replaces the menu
        render(getPage());

        // Then it does not leave a debug-banner reservation behind
        expect(screen.UNSAFE_queryAllByType(ScrollView)).toHaveLength(0);
        expect(screen.UNSAFE_queryAllByType(DebugTabViewPlaceholder)).toHaveLength(0);
    });
});
