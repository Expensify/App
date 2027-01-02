import {render, screen} from '@testing-library/react-native';

import NavigationSectionHeader from '@components/Navigation/NavigationSectionHeader';
import SidebarRowTitle from '@components/Navigation/SidebarRow/SidebarRowTitle';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {openPolicyInitialPage} from '@libs/actions/Policy/Policy';

import {WorkspaceInitialPage} from '@pages/workspace/WorkspaceInitialPage';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import type * as ReactNavigation from '@react-navigation/native';

import React from 'react';

import createMock from '../utils/createMock';

const mockFullPageNotFoundView = jest.fn(({children}: {children: React.ReactNode}) => children);
let mockActiveRoute: string | undefined;
let mockIsWorkspacesTabFocused = true;

jest.mock('@libs/actions/Policy/Policy', () => ({
    clearErrors: jest.fn(),
    openPolicyInitialPage: jest.fn(),
    removeWorkspace: jest.fn(),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    closeRHPFlow: jest.fn(),
    isNavigationReady: () => Promise.resolve(),
}));

jest.mock('@react-navigation/native', () => {
    const navigation = jest.requireActual<typeof ReactNavigation>('@react-navigation/native');
    return {
        ...navigation,
        useFocusEffect: (callback: () => void) => callback(),
        useIsFocused: () => true,
        useNavigationState: () => mockActiveRoute,
    };
});

jest.mock('@hooks/useBeforeRemove', () => jest.fn());
jest.mock('@hooks/useCardFeedErrors', () => () => ({shouldShowRbrForWorkspaceAccountID: {}}));
jest.mock('@hooks/useCurrencyList', () => ({useCurrencyListActions: () => ({convertToDisplayString: jest.fn()})}));
jest.mock('@hooks/useGetReceiptPartnersIntegrationData', () => () => ({shouldShowEnterCredentialsError: false}));
jest.mock('@hooks/useIsWorkspacesTabFocused', () => () => mockIsWorkspacesTabFocused);
jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: () => new Proxy({}, {get: () => 'icon'}),
}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: false})));
jest.mock('@hooks/useOnyx', () => () => [undefined]);
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: () => false, isBetaEnabledOrUnknown: () => false}));
jest.mock('@hooks/usePolicyConnectionsPrefetch', () => jest.fn());
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: true}));
jest.mock('@hooks/useSingleExecution', () => () => ({singleExecution: (callback: () => void) => callback, isExecuting: false}));
jest.mock('@hooks/useThemeStyles', () => () => ({
    alignItemsCenter: {},
    flexColumn: {},
    flexRow: {},
    gap2: {},
    gap4: {},
    mh3: {},
    mt3: {},
    mutedNormalTextLabel: {},
    overflowVisible: {},
    pb4: {},
    pb14: {},
    ph5: {},
    pv2: {},
    searchTypeMenuAccordionPadding: {},
    sectionMenuItem: () => ({}),
}));
jest.mock('@hooks/useWaitForNavigation', () => () => (callback: () => void) => callback);
jest.mock('@hooks/useWorkspaceAccountID', () => jest.fn());

jest.mock('@components/BlockingViews/FullPageNotFoundView', () => (props: {children: React.ReactNode; shouldShow: boolean}) => mockFullPageNotFoundView(props));
jest.mock('@components/Avatar/UserAvatar', () => jest.fn(() => null));
jest.mock('@components/Avatar/WorkspaceAvatar', () => jest.fn(() => null));
jest.mock('@components/Navigation/AccountAvatarButton', () => jest.fn(() => null));
// The rows are laid out by the MenuItem parts, which only need to pass their children through for the test to read each row's title
jest.mock('@components/MenuItem', () => {
    const passThrough = ({children}: {children?: React.ReactNode}) => children;
    return {
        __esModule: true,
        default: {Root: passThrough, Row: passThrough, Leading: passThrough, Content: passThrough, Trailing: passThrough, Icon: () => null, BrickRoadIndicator: () => null},
    };
});
jest.mock('@components/Navigation/SidebarRow/SidebarRowTitle', () => jest.fn(() => null));
jest.mock('@components/Navigation/SidebarRow/SidebarRowBadge', () => jest.fn(() => null));
jest.mock(
    '@components/Tooltip/EducationalTooltip',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@pages/workspace/WorkspaceMenuItemHighlight',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@components/Text', () => jest.fn(() => null));
jest.mock('@components/Navigation/TabBarBottomContent/useTabRootScreenWrapperProps', () => () => ({}));
jest.mock('@components/Navigation/TabBarBottomContent/useTabRootScrollProps', () => () => ({}));
jest.mock(
    '@components/OfflineWithFeedback',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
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

/** Reads the menu's section titles and rows in the order they render. It looks for the menu's own components so the page header's text doesn't count as a row. */
function getRenderedMenuEntries() {
    const menuNodes = screen.UNSAFE_root.findAll((node) => node.type === NavigationSectionHeader.Title || node.type === SidebarRowTitle);
    return menuNodes.map((node) => {
        const isSectionTitle = node.type === NavigationSectionHeader.Title;
        const text: unknown = node.props.children;
        return {text: typeof text === 'string' ? text : undefined, isSectionTitle};
    });
}

describe('WorkspaceInitialPage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockActiveRoute = undefined;
        mockIsWorkspacesTabFocused = true;
    });

    it('waits for route params before fetching policy data', () => {
        const props = createMock<React.ComponentProps<typeof WorkspaceInitialPage>>({route: {params: undefined}});
        render(
            <OnyxListItemProvider>
                <WorkspaceInitialPage {...props} />
            </OnyxListItemProvider>,
        );

        expect(openPolicyInitialPage).not.toHaveBeenCalled();
    });

    it('titles each section above its first visible row and skips sections without rows', () => {
        // Given an admin of a minimal Track workspace, where Categories is the only optional feature enabled
        const policy = createMock<Policy>({
            id: '1',
            name: 'Track workspace',
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.ADMIN,
            areCategoriesEnabled: true,
        });
        const props = createMock<React.ComponentProps<typeof WorkspaceInitialPage>>({policy, route: {params: {policyID: policy.id}}});

        // When the Workspace menu renders
        render(
            <OnyxListItemProvider>
                <WorkspaceInitialPage {...props} />
            </OnyxListItemProvider>,
        );

        // Then Overview has no title, each non-empty section is titled once, and Spend and Earn get no title because none of their features is on
        expect(getRenderedMenuEntries()).toEqual([
            {text: 'workspace.common.profile', isSectionTitle: false},
            {text: 'workspace.moreFeatures.organizeSection.title', isSectionTitle: true},
            {text: 'common.reports', isSectionTitle: false},
            {text: 'workspace.common.categories', isSectionTitle: false},
            {text: 'workspace.common.connections', isSectionTitle: false},
            {text: 'workspace.moreFeatures.manageSection.title', isSectionTitle: true},
            {text: 'workspace.common.members', isSectionTitle: false},
            {text: 'agentsPage.title', isSectionTitle: false},
            {text: 'workspace.common.rooms', isSectionTitle: false},
            {text: 'workspace.moreFeatures.configureSection.title', isSectionTitle: true},
            {text: 'workspace.common.moreFeatures', isSectionTitle: false},
        ]);
    });

    it.each([CONST.POLICY.TYPE.PERSONAL, undefined])('shows no section titles when the policy is not a group policy: %s', (type) => {
        // Given a personal policy, or a policy that has not loaded yet, where only Overview, Members and Rooms are available
        const policy = type ? createMock<Policy>({id: '1', name: 'Personal workspace', type, role: CONST.POLICY.ROLE.ADMIN}) : undefined;
        const props = createMock<React.ComponentProps<typeof WorkspaceInitialPage>>({policy, route: {params: {policyID: '1'}}});

        // When the Workspace menu renders
        render(
            <OnyxListItemProvider>
                <WorkspaceInitialPage {...props} />
            </OnyxListItemProvider>,
        );

        // Then the three rows render as one plain list, because three rows are too few to be worth grouping
        expect(getRenderedMenuEntries()).toEqual([
            {text: 'workspace.common.profile', isSectionTitle: false},
            {text: 'workspace.common.members', isSectionTitle: false},
            {text: 'workspace.common.rooms', isSectionTitle: false},
        ]);
    });
});
