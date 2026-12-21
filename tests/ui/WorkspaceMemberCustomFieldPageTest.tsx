import {render} from '@testing-library/react-native';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import WorkspaceMemberCustomFieldPage from '@pages/workspace/members/WorkspaceMemberCustomFieldPage';

import CONST from '@src/CONST';
import SCREENS from '@src/SCREENS';
import type {Policy} from '@src/types/onyx';

import type React from 'react';
import type {PropsWithChildren} from 'react';

import createMock from '../utils/createMock';

const POLICY_ID = 'FE51B783319C2F40';
const CAROL_ACCOUNT_ID = 333;
const CAROL_LOGIN = 'carol@example.com';

jest.mock('@components/Form/FormProvider', () => jest.fn(() => null));
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => jest.fn(() => null));
jest.mock('@components/ScreenWrapper', () => jest.fn(({children}: PropsWithChildren) => children));
jest.mock('@components/Text', () => jest.fn(() => null));
jest.mock('@hooks/useAutoFocusInput', () => jest.fn(() => ({inputCallbackRef: jest.fn()})));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
jest.mock('@hooks/usePersonalDetails', () => ({usePersonalDetail: jest.fn(() => ['carol@example.com'])}));
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => new Proxy({}, {get: () => ({})})));
jest.mock('@pages/workspace/AccessOrNotFoundWrapper', () => ({
    __esModule: true,
    default: jest.fn(({children, shouldBeBlocked}: PropsWithChildren<{shouldBeBlocked?: boolean}>) => (shouldBeBlocked ? null : children)),
}));
jest.mock('@pages/workspace/withPolicyAndFullscreenLoading', () => (Component: React.ComponentType) => Component);

// The route types the last segment as a custom field, but a URL can hold any text there
type PageProps = {
    policy: Policy;
    route: {name: typeof SCREENS.WORKSPACE.MEMBER_CUSTOM_FIELD; params: {policyID: string; accountID: string; customFieldType: string}};
};

describe('WorkspaceMemberCustomFieldPage', () => {
    const policy = createMock<Policy>({id: POLICY_ID, role: CONST.POLICY.ROLE.ADMIN, employeeList: {[CAROL_LOGIN]: {email: CAROL_LOGIN}}});

    const renderPage = (customFieldType: string) => {
        // The HOC mock exposes the wrapped screen directly, which accepts the policy prop that the production HOC normally injects.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the test HOC mock returns the unwrapped component, and the route param is widened to any URL text
        const UnwrappedPage = WorkspaceMemberCustomFieldPage as unknown as React.ComponentType<PageProps>;
        render(
            <UnwrappedPage
                policy={policy}
                route={{name: SCREENS.WORKSPACE.MEMBER_CUSTOM_FIELD, params: {policyID: POLICY_ID, accountID: String(CAROL_ACCOUNT_ID), customFieldType}}}
            />,
        );
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it("opens for one of the member's custom fields", () => {
        // Given a link to Carol's first custom field
        // When the admin opens it
        renderPage('customField1');

        // Then the page opens
        expect(jest.mocked(AccessOrNotFoundWrapper).mock.lastCall?.[0].shouldBeBlocked).toBe(false);
    });

    it("shows not found for a member subpage that isn't a custom field", () => {
        // Given a tag visibility link with its orderWeight removed, which the custom field route also matches
        // When the admin opens it
        renderPage('tag-visibility');

        // Then the page is blocked instead of opening a custom field form for "tag-visibility"
        expect(jest.mocked(AccessOrNotFoundWrapper).mock.lastCall?.[0].shouldBeBlocked).toBe(true);
    });
});
