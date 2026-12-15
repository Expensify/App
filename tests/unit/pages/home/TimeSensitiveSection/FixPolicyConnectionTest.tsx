import {fireEvent, render, screen} from '@testing-library/react-native';

import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import FixPolicyConnection from '@src/pages/home/TimeSensitiveSection/items/FixPolicyConnection';
import ROUTES from '@src/ROUTES';

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        navigate: jest.fn(),
    },
}));

jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: jest.fn((key: string) => key)})));

jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: jest.fn(() => ({
        Connect: () => null,
    })),
}));

jest.mock('@hooks/useResponsiveLayout', () => jest.fn(() => ({shouldUseNarrowLayout: false})));
jest.mock('@hooks/useTheme', () => jest.fn(() => ({white: '#fff'})));
jest.mock('@hooks/useThemeStyles', () =>
    jest.fn(
        () =>
            new Proxy(
                {},
                {
                    get: () => jest.fn(() => ({})),
                },
            ),
    ),
);

const POLICY_ID = 'ABC123';

describe('FixPolicyConnection', () => {
    beforeEach(() => {
        jest.mocked(Navigation.navigate).mockClear();
    });

    it.each([
        {connectionName: CONST.POLICY.CONNECTIONS.NAME.XERO, tab: CONST.TAB.CONNECTIONS.ACCOUNTING},
        {connectionName: CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, tab: CONST.TAB.CONNECTIONS.PEOPLE},
        {connectionName: CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS, tab: CONST.TAB.CONNECTIONS.RECRUITING},
    ])('opens the $tab tab of Connections when Fix is pressed for $connectionName', ({connectionName, tab}) => {
        // Given a broken connection row for a workspace
        render(
            <FixPolicyConnection
                connectionName={connectionName}
                policyID={POLICY_ID}
                policyName="Workspace"
                integrationName="Integration"
            />,
        );

        // When the admin presses the Fix CTA
        fireEvent.press(screen.getByText('homePage.timeSensitiveSection.ctaFix'));

        // Then Connections opens on the tab that lists this connection, so the admin sees the broken connection
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_CONNECTIONS.getRoute(POLICY_ID, undefined, undefined, undefined, undefined, tab));
    });
});
