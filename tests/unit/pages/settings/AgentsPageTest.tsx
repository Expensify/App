import {render, screen} from '@testing-library/react-native';

import {usePersonalDetails} from '@components/OnyxListItemProvider';

import useOnyx from '@hooks/useOnyx';

import AgentsPage from '@pages/settings/Agents/AgentsPage';

import {openAgentsPage} from '@userActions/Agent';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type ReactNative from 'react-native';

import React from 'react';

jest.mock('@userActions/Agent', () => ({
    openAgentsPage: jest.fn(),
}));

jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string) => key,
    })),
);

jest.mock('@hooks/useThemeStyles', () =>
    jest.fn(
        () =>
            new Proxy(
                {},
                {
                    get: () => ({}),
                },
            ),
    ),
);

jest.mock('@hooks/useResponsiveLayout', () => jest.fn(() => ({shouldUseNarrowLayout: false})));

jest.mock('@hooks/useScreenWrapperTransitionStatus', () => ({
    __esModule: true,
    default: () => ({didScreenTransitionEnd: true}),
}));

jest.mock('@components/Tables/AgentsTable', () => {
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');
    function MockAgentsTable({agents}: {agents: Array<{displayName: string; ownerDisplayName?: string}>}) {
        if (agents.length === 0) {
            return <Text>agentsPage.emptyAgents.title</Text>;
        }

        return agents.map((agent) => (
            <Text
                key={agent.displayName}
                testID={`agent-${agent.displayName}`}
            >
                {agent.displayName}
                {agent.ownerDisplayName}
            </Text>
        ));
    }
    return MockAgentsTable;
});

jest.mock('@hooks/useDocumentTitle', () => jest.fn());

jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyIllustrations: jest.fn(() => ({TvScreenRobot: 1, AiBot: 1})),
    useMemoizedLazyExpensifyIcons: jest.fn(() => ({Plus: 1})),
}));

jest.mock('@hooks/useOnyx', () => jest.fn(() => [undefined, {status: 'loaded'}]));
jest.mock('@hooks/usePrevious', () => jest.fn(() => []));

jest.mock('@components/OnyxListItemProvider', () => ({
    usePersonalDetails: jest.fn(() => ({})),
    useSession: jest.fn(() => ({})),
    useAllReportsTransactionsAndViolations: jest.fn(() => ({})),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
}));

jest.mock('@react-navigation/native', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@react-navigation/native');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        useIsFocused: () => true,
        useRoute: jest.fn(() => ({name: '', key: '', params: {}})),
    };
});

jest.mock('@components/ScreenWrapper', () => {
    function MockScreenWrapper({children}: {children: React.ReactNode}) {
        return children;
    }
    return MockScreenWrapper;
});

jest.mock('@components/ScrollView', () => {
    function MockScrollView({children}: {children: React.ReactNode}) {
        return children;
    }
    return MockScrollView;
});

jest.mock('@components/EmptyStateComponent/GenericEmptyStateComponent', () => {
    function MockEmptyState({title}: {title: string}) {
        return title;
    }
    return MockEmptyState;
});

jest.mock('@components/SelectionList', () => {
    function MockSelectionList({data}: {data: Array<{text: string}>}) {
        return (data ?? []).map((item) => item.text).join(',');
    }
    return MockSelectionList;
});

jest.mock('@components/SelectionList/ListItem/UserListItem', () => 'UserListItem');

jest.mock('@components/RenderHTML', () => {
    function MockRenderHTML({html}: {html: string}) {
        return html;
    }
    return MockRenderHTML;
});

const mockOpenAgentsPage = jest.mocked(openAgentsPage);
const mockUseOnyx = jest.mocked(useOnyx);
const mockUsePersonalDetails = jest.mocked(usePersonalDetails);

describe('AgentsPage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockUseOnyx.mockReturnValue([undefined, {status: 'loaded'}]);
        mockUsePersonalDetails.mockReturnValue({});
    });

    it('renders page content', () => {
        const {toJSON} = render(<AgentsPage />);
        const output = JSON.stringify(toJSON());

        expect(output).toContain('agentsPage.title');
    });

    it('calls openAgentsPage on mount', () => {
        render(<AgentsPage />);

        expect(mockOpenAgentsPage).toHaveBeenCalledTimes(1);
    });

    it('fetches agents again only after app loading finishes while the page stays mounted', () => {
        // Given a mounted Agents page that has already fetched agents for the current account.
        let isLoadingApp = false;
        mockUseOnyx.mockImplementation((key) => {
            if (key === ONYXKEYS.IS_LOADING_APP) {
                return [isLoadingApp, {status: 'loaded'}];
            }
            return [undefined, {status: 'loaded'}];
        });
        const {rerender} = render(<AgentsPage />);
        expect(mockOpenAgentsPage).toHaveBeenCalledTimes(1);

        // When a Copilot switch starts, avoid fetching with the previous account's token.
        isLoadingApp = true;
        rerender(<AgentsPage />);

        // Then no additional request is sent during the transition.
        expect(mockOpenAgentsPage).toHaveBeenCalledTimes(1);

        // When OpenApp finishes, the same mounted page receives the completed loading state.
        isLoadingApp = false;
        rerender(<AgentsPage />);

        // Then agents are fetched again for the active account.
        expect(mockOpenAgentsPage).toHaveBeenCalledTimes(2);
    });

    it('waits for app loading to finish before fetching agents on initial mount', () => {
        // Given an account transition that is still loading when the Agents page opens.
        let isLoadingApp = true;
        mockUseOnyx.mockImplementation((key) => {
            if (key === ONYXKEYS.IS_LOADING_APP) {
                return [isLoadingApp, {status: 'loaded'}];
            }
            return [undefined, {status: 'loaded'}];
        });

        // When the page mounts before the active account is ready.
        const {rerender} = render(<AgentsPage />);

        // Then fetching is deferred until OpenApp completes the transition.
        expect(mockOpenAgentsPage).not.toHaveBeenCalled();
        isLoadingApp = false;
        rerender(<AgentsPage />);
        expect(mockOpenAgentsPage).toHaveBeenCalledTimes(1);
    });

    it('shows empty state when no agents exist', () => {
        mockUseOnyx.mockReturnValue([undefined, {status: 'loaded'}]);

        const {toJSON} = render(<AgentsPage />);

        expect(JSON.stringify(toJSON())).toContain('agentsPage.emptyAgents.title');
    });

    it('shows agent list when agents exist in Onyx', () => {
        const TEST_ACCOUNT_ID = 12345;
        mockUseOnyx.mockImplementation((key) => {
            if (key === ONYXKEYS.COLLECTION.AGENT) {
                return [{[`${ONYXKEYS.COLLECTION.AGENT}${TEST_ACCOUNT_ID}`]: {prompt: 'Test prompt'}}, {status: 'loaded'}];
            }
            return [undefined, {status: 'loaded'}];
        });
        mockUsePersonalDetails.mockReturnValue({
            [TEST_ACCOUNT_ID]: {
                accountID: TEST_ACCOUNT_ID,
                displayName: 'Test Agent',
                login: 'agent@example.com',
                avatar: undefined,
            },
        });

        render(<AgentsPage />);

        expect(screen.getByText('Test Agent')).toBeOnTheScreen();
        expect(screen.queryByText('agentsPage.emptyAgents.title')).not.toBeOnTheScreen();
    });

    it('shows the owning domain without requiring its personal details', () => {
        // Given a domain-owned agent whose owner has no personal-details entry.
        const agentAccountID = 12345;
        const ownerAccountID = 67890;
        const domainDefaultSecurityGroupIDKey = 'domain_defaultSecurityGroupID';
        mockUsePersonalDetails.mockReturnValue({
            [agentAccountID]: {accountID: agentAccountID, displayName: 'RuleBot', login: 'rulebot_12345@expensify.ai'},
        });
        mockUseOnyx.mockImplementation((key) => {
            if (key === ONYXKEYS.COLLECTION.AGENT) {
                return [
                    {
                        [`${ONYXKEYS.COLLECTION.AGENT}${agentAccountID}`]: {
                            prompt: 'Review reports',
                            ownerAccountID,
                            ownerType: CONST.AGENTS.OWNER_TYPE.DOMAIN,
                        },
                    },
                    {status: 'loaded'},
                ];
            }
            if (key === ONYXKEYS.COLLECTION.DOMAIN) {
                return [
                    {
                        [`${ONYXKEYS.COLLECTION.DOMAIN}${ownerAccountID}`]: {
                            accountID: ownerAccountID,
                            email: '+@example.com',
                            validated: true,
                            [domainDefaultSecurityGroupIDKey]: '',
                        },
                    },
                    {status: 'loaded'},
                ];
            }
            return [undefined, {status: 'loaded'}];
        });

        // When the account Agents page renders.
        render(<AgentsPage />);

        // Then the owner column identifies the domain instead of showing a blank label.
        expect(screen.getByTestId('agent-RuleBot')).toHaveTextContent(/example\.com/);
    });

    it('excludes agents whose personal details are missing from the list', () => {
        const TEST_ACCOUNT_ID = 12345;
        mockUseOnyx.mockImplementation((key) => {
            if (key === ONYXKEYS.COLLECTION.AGENT) {
                return [{[`${ONYXKEYS.COLLECTION.AGENT}${TEST_ACCOUNT_ID}`]: {prompt: 'Test prompt'}}, {status: 'loaded'}];
            }
            return [undefined, {status: 'loaded'}];
        });
        // personalDetailsList has no entry for TEST_ACCOUNT_ID
        mockUsePersonalDetails.mockReturnValue({});

        const {toJSON} = render(<AgentsPage />);

        expect(JSON.stringify(toJSON())).toContain('agentsPage.emptyAgents.title');
    });

    it.each([
        {order: 'details before the real record, with the mapping', hasMapping: true, shownName: 'Created agent'},
        {order: 'details before the mapping and the real record', hasMapping: false, shownName: 'Pending agent'},
    ])('keeps a new agent listed once when another tab sends its $order', ({hasMapping, shownName}) => {
        // Given a second tab that received the write replacing the new agent's temporary details with the real ones, but not
        // the real agent's record yet, so the temporary record is the only one this tab holds
        const temporaryAccountID = 7392018465730291;
        const realAccountID = 12348;
        mockUseOnyx.mockImplementation((key) => {
            if (key === ONYXKEYS.COLLECTION.AGENT) {
                return [
                    {
                        [`${ONYXKEYS.COLLECTION.AGENT}${temporaryAccountID}`]: {
                            prompt: 'Pending prompt',
                            fallbackDisplayName: 'Pending agent',
                            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                        },
                    },
                    {status: 'loaded'},
                ];
            }
            if (key === ONYXKEYS.OPTIMISTIC_AGENT_ACCOUNT_ID_MAPPING) {
                return [hasMapping ? {[temporaryAccountID]: realAccountID} : undefined, {status: 'loaded'}];
            }
            return [undefined, {status: 'loaded'}];
        });
        mockUsePersonalDetails.mockReturnValue({[realAccountID]: {accountID: realAccountID, displayName: 'Created agent', login: 'agent+12348@expensify.ai'}});

        // When the Agents page renders
        render(<AgentsPage />);

        // Then the agent is listed once, with the real name once the mapping links them, or its saved name before that
        expect(screen.getAllByText(shownName)).toHaveLength(1);
        expect(screen.queryByText('agentsPage.emptyAgents.title')).not.toBeOnTheScreen();
    });
});
