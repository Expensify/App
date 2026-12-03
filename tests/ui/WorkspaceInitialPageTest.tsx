import {render, screen} from '@testing-library/react-native';

import HighlightableMenuItem from '@components/HighlightableMenuItem';
import NavigationSectionHeader from '@components/Navigation/NavigationSectionHeader';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import Text from '@components/Text';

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
let mockShouldUseNarrowLayout = true;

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
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: mockShouldUseNarrowLayout}));
jest.mock('@hooks/useSingleExecution', () => () => ({singleExecution: (callback: () => void) => callback, isExecuting: false}));
jest.mock('@hooks/useThemeStyles', () => () => ({
    flexColumn: {},
    mh3: {},
    mt3: {},
    overflowVisible: {},
    pb4: {},
    pb14: {},
    ph5: {},
    pv2: {},
    sectionMenuItem: () => ({}),
}));
jest.mock('@hooks/useWaitForNavigation', () => () => (callback: () => void) => callback);
jest.mock('@hooks/useWorkspaceAccountID', () => jest.fn());

jest.mock('@components/BlockingViews/FullPageNotFoundView', () => (props: {children: React.ReactNode; shouldShow: boolean}) => mockFullPageNotFoundView(props));
jest.mock('@components/Avatar/UserAvatar', () => jest.fn(() => null));
jest.mock('@components/Avatar/WorkspaceAvatar', () => jest.fn(() => null));
jest.mock('@components/Navigation/AccountAvatarButton', () => jest.fn(() => null));
jest.mock('@components/HighlightableMenuItem', () => jest.fn());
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

describe('WorkspaceInitialPage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockActiveRoute = undefined;
        mockIsWorkspacesTabFocused = true;
        mockShouldUseNarrowLayout = true;
        jest.mocked(HighlightableMenuItem).mockImplementation(({title}) => <Text accessibilityRole={CONST.ROLE.TAB}>{title}</Text>);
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

    it.each([true, false])('omits empty sections on a minimal Track workspace (narrow: %s)', (isNarrow) => {
        // Given a Track workspace with just Categories enabled
        mockShouldUseNarrowLayout = isNarrow;
        const policy = createMock<Policy>({id: '1', type: CONST.POLICY.TYPE.TEAM, role: CONST.POLICY.ROLE.ADMIN, areCategoriesEnabled: true});
        const props = createMock<React.ComponentProps<typeof WorkspaceInitialPage>>({policy, route: {params: {policyID: '1'}}});

        // When its workspace menu renders in either layout
        render(
            <OnyxListItemProvider>
                <WorkspaceInitialPage {...props} />
            </OnyxListItemProvider>,
        );

        // Then only populated groups have headings, and Overview remains ungrouped
        expect(screen.UNSAFE_getAllByType(NavigationSectionHeader.Title).map((heading) => String(heading.props.children))).toEqual([
            'workspace.moreFeatures.organizeSection.title',
            'workspace.moreFeatures.manageSection.title',
            'workspace.connections.configure',
        ]);
        expect(screen.getAllByRole(CONST.ROLE.TAB).map((item) => String(item.props.children))).toEqual([
            'workspace.common.profile',
            'common.reports',
            'workspace.common.categories',
            'workspace.common.connections',
            'workspace.common.members',
            'agentsPage.title',
            'workspace.common.rooms',
            'workspace.common.moreFeatures',
        ]);
        expect(screen.queryByText('workspace.moreFeatures.spendSection.title')).toBeNull();
        expect(screen.queryByText('workspace.moreFeatures.earnSection.title')).toBeNull();
    });

    it('renders all populated sections in the agreed order', () => {
        // Given an admin on a fully enabled Control workspace
        const policy = createMock<Policy>({
            id: '1',
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.ADMIN,
            areCategoriesEnabled: true,
            areTagsEnabled: true,
            tax: {trackingEnabled: true},
            areWorkflowsEnabled: true,
            areRulesEnabled: true,
            areExpensifyCardsEnabled: true,
            areCompanyCardsEnabled: true,
            isTravelEnabled: true,
            areDistanceRatesEnabled: true,
            arePerDiemRatesEnabled: true,
            units: {time: {enabled: true}},
            areInvoicesEnabled: true,
        });
        const props = createMock<React.ComponentProps<typeof WorkspaceInitialPage>>({policy, route: {params: {policyID: '1'}}});

        // When the menu renders
        render(
            <OnyxListItemProvider>
                <WorkspaceInitialPage {...props} />
            </OnyxListItemProvider>,
        );

        // Then all five headings appear once and static headings are not buttons
        expect(screen.UNSAFE_getAllByType(NavigationSectionHeader.Title).map((heading) => String(heading.props.children))).toEqual([
            'workspace.moreFeatures.organizeSection.title',
            'workspace.moreFeatures.manageSection.title',
            'workspace.moreFeatures.spendSection.title',
            'workspace.moreFeatures.earnSection.title',
            'workspace.connections.configure',
        ]);
        expect(screen.queryByRole(CONST.ROLE.BUTTON, {name: 'workspace.moreFeatures.spendSection.title'})).toBeNull();
    });

    it.each([CONST.POLICY.TYPE.PERSONAL, undefined])('renders non-group policies without headings: %s', (type) => {
        // Given a personal policy or a policy that has not loaded yet
        const policy = type ? createMock<Policy>({id: '1', type, role: CONST.POLICY.ROLE.ADMIN}) : undefined;
        const props = createMock<React.ComponentProps<typeof WorkspaceInitialPage>>({policy, route: {params: {policyID: '1'}}});

        // When its workspace menu renders
        render(
            <OnyxListItemProvider>
                <WorkspaceInitialPage {...props} />
            </OnyxListItemProvider>,
        );

        // Then the three existing destinations remain visible with no section headings
        expect(screen.UNSAFE_queryAllByType(NavigationSectionHeader)).toHaveLength(0);
        expect(screen.getAllByRole(CONST.ROLE.TAB).map((item) => String(item.props.children))).toEqual(['workspace.common.profile', 'workspace.common.members', 'workspace.common.rooms']);
    });
});
