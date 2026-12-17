import {render} from '@testing-library/react-native';

import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';
import WorkspaceOverviewSharePage from '@pages/workspace/WorkspaceOverviewSharePage';

import CONST from '@src/CONST';
import type {Account, Policy} from '@src/types/onyx';

import React from 'react';

const mockAccount = jest.fn<Account | undefined, []>(() => ({isFromPublicDomain: false}));

// withPolicy injects the policy from Onyx; the test injects it directly instead.
jest.mock('@pages/workspace/withPolicy', () => (component: unknown) => component);
jest.mock(
    '@pages/workspace/AccessOrNotFoundWrapper',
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
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => jest.fn(() => null));
jest.mock('@components/QRShare/QRShareWithDownload', () => jest.fn(() => null));
jest.mock('@components/ContextMenuItem', () => jest.fn(() => null));
jest.mock('@components/RenderHTML', () => jest.fn(() => null));
jest.mock('@pages/workspace/workflows/ToggleSettingsOptionRow', () => jest.fn(() => null));
jest.mock('@libs/shouldAllowDownloadQRCode', () => ({__esModule: true, default: false}));
jest.mock('@components/OnyxListItemProvider', () => ({useSession: () => ({email: 'admin@acme.com'})}));
jest.mock('@hooks/useOnyx', () =>
    jest.fn((_key: string, options?: {selector?: (account: Account | undefined) => unknown}) => {
        const account = mockAccount();
        return [options?.selector ? options.selector(account) : account];
    }),
);
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string) => key,
    })),
);

type PageProps = {policy: Policy};

// The identity-mocked withPolicy renders the inner component, so re-type the export to the props it actually accepts.
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- re-typing the identity-mocked HOC export to its inner component props
const Page = WorkspaceOverviewSharePage as unknown as React.ComponentType<PageProps>;

function renderPage(policyOverrides: Partial<Policy> = {}) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- only the fields below are read by the pre-approval toggle
    const policy = {id: 'policy1', name: 'Acme', owner: 'owner@acme.com', type: CONST.POLICY.TYPE.TEAM, automaticJoiningEnabled: true, ...policyOverrides} as Policy;
    render(<Page policy={policy} />);
}

describe('WorkspaceOverviewSharePage pre-approval toggle', () => {
    const mockedToggleRow = jest.mocked(ToggleSettingOptionRow);

    beforeEach(() => {
        mockedToggleRow.mockClear();
        mockAccount.mockImplementation(() => ({isFromPublicDomain: false}));
    });

    it('shows the toggle for a private domain workspace with a loaded value', () => {
        // Given a Collect workspace on a private domain whose pre-approval value is loaded
        // When the Share page renders
        renderPage();

        // Then the pre-approval toggle is shown with the saved value
        expect(mockedToggleRow).toHaveBeenCalled();
        expect(mockedToggleRow.mock.lastCall?.[0].isActive).toBe(true);
    });

    it('hides the toggle on a Submit workspace', () => {
        // Given a Submit workspace, where the backend rejects turning auto-join off
        // When the Share page renders
        renderPage({type: CONST.POLICY.TYPE.SUBMIT});

        // Then the toggle is hidden so the admin never hits a change that always fails
        expect(mockedToggleRow).not.toHaveBeenCalled();
    });

    it('hides the toggle when the account is on a public domain', () => {
        // Given an account the backend marks as public domain, even though the owner's domain looks private to the App
        mockAccount.mockImplementation(() => ({isFromPublicDomain: true}));

        // When the Share page renders
        renderPage();

        // Then the toggle is hidden, following the backend's classification
        expect(mockedToggleRow).not.toHaveBeenCalled();
    });

    it('hides the toggle until the saved value is loaded', () => {
        // Given a workspace whose pre-approval value has not loaded yet
        // When the Share page renders
        renderPage({automaticJoiningEnabled: undefined});

        // Then the toggle stays hidden so an unknown value is never shown as disabled
        expect(mockedToggleRow).not.toHaveBeenCalled();
    });
});
