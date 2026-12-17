import {render, waitFor} from '@testing-library/react-native';

import ValidateCodeActionContent from '@components/ValidateCodeActionModal/ValidateCodeActionContent';

import useOnyx from '@hooks/useOnyx';

import Navigation from '@navigation/Navigation';
import type {PlatformStackNavigationProp, PlatformStackScreenProps} from '@navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@navigation/types';

import WorkspaceVerifyWorkAccountPage from '@pages/workspace/companyCards/WorkspaceVerifyWorkAccountPage';
import WorkspaceExpensifyCardVerifyWorkAccountPage from '@pages/workspace/expensifyCard/WorkspaceExpensifyCardVerifyWorkAccountPage';

import {updateSelectedFeed} from '@userActions/Card';
import {linkCardFeedToPolicy} from '@userActions/CompanyCards';
import {resendValidateCode} from '@userActions/User';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import type {ReactNode} from 'react';
import type {OnyxStateView} from 'react-native-onyx';

import {CONST as COMMON_CONST} from 'expensify-common';
import React from 'react';

import createMock from '../../utils/createMock';

let mockLoginList: Record<string, {validatedDate?: string}> = {};
type MockOnyxState = Pick<OnyxStateView, typeof ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER | typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.DOMAIN>;
let mockOnyxState = createMock<MockOnyxState>({});

jest.mock('@components/ValidateCodeActionModal/ValidateCodeActionContent', () => jest.fn(() => null));
jest.mock(
    '@pages/workspace/AccessOrNotFoundWrapper',
    () =>
        ({children}: {children: ReactNode}) =>
            children,
);
jest.mock('@hooks/useLocalize', () => () => ({
    translate: (key: string) => key,
}));
jest.mock('@hooks/useOnyx', () => jest.fn());
jest.mock('@hooks/useOnyxState', () => (selector: (state: MockOnyxState) => unknown) => selector(mockOnyxState));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 777}));
jest.mock('@hooks/useFeedKeysWithAssignedCards', () => () => ({}));
jest.mock('@hooks/usePrimaryContactMethod', () => () => 'work@company.com');
jest.mock('@libs/ErrorUtils', () => ({
    getMicroSecondOnyxErrorWithTranslationKey: jest.fn(),
}));
jest.mock('@navigation/Navigation', () => ({
    goBack: jest.fn(),
    closeRHPFlow: jest.fn(),
}));
jest.mock('@userActions/User', () => ({
    resendValidateCode: jest.fn(),
}));
jest.mock('@userActions/CompanyCards', () => ({
    linkCardFeedToPolicy: jest.fn(),
}));
jest.mock('@userActions/Card', () => ({
    updateSelectedFeed: jest.fn(),
    updateSelectedExpensifyCardFeed: jest.fn(),
}));
jest.mock('@userActions/Policy/Policy', () => ({
    clearGetAccessiblePoliciesErrors: jest.fn(),
    validateUserAndGetAccessiblePolicies: jest.fn(),
}));

describe('Workspace work account verification pages', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockLoginList = {};
        mockOnyxState = createMock<MockOnyxState>({});
        jest.mocked(useOnyx).mockImplementation((key) => [key === ONYXKEYS.LOGINS ? mockLoginList : undefined, {status: 'loaded'}]);
        jest.mocked(linkCardFeedToPolicy).mockResolvedValue(undefined);
    });

    it('links an unlinked CSV feed after verification, including late-arriving feed data, only once', async () => {
        // Given a verified work email and an unlinked feed absent from all policy groupings
        const workEmail = 'WORK@COMPANY.COM';
        mockLoginList = {[workEmail]: {validatedDate: '2026-12-17'}};
        const route: PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.COMPANY_CARD_VERIFY_WORK_EMAIL>['route'] = {
            key: 'company-card-verify',
            name: SCREENS.WORKSPACE.COMPANY_CARD_VERIFY_WORK_EMAIL,
            params: {policyID: 'policy1', feed: '123_ccupload1'},
        };
        const page = (
            <WorkspaceVerifyWorkAccountPage
                route={route}
                navigation={createMock<PlatformStackNavigationProp<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.COMPANY_CARD_VERIFY_WORK_EMAIL>>({})}
            />
        );
        const {rerender} = render(page);
        expect(linkCardFeedToPolicy).not.toHaveBeenCalled();

        // When admin-visible domain data arrives without loaded cards or any linked workspace
        mockOnyxState = createMock<MockOnyxState>({
            [ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER]: {
                [`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}123`]: {settings: {companyCards: {ccupload1: {country: 'US'}}}},
            },
            [ONYXKEYS.COLLECTION.DOMAIN]: {
                [`${ONYXKEYS.COLLECTION.DOMAIN}123`]: {accountID: 123, [`${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}0` as const]: 777},
            },
        });
        // The mocked store has no subscription, so a new route reference also rerenders the compiler-cached content.
        rerender(React.cloneElement(page, {route: {...route}}));

        // Then verification links and selects the feed rather than silently doing nothing
        await waitFor(() => expect(linkCardFeedToPolicy).toHaveBeenCalledTimes(1));
        expect(linkCardFeedToPolicy).toHaveBeenCalledWith(123, 'policy1', CONST.COMPANY_CARD.LINK_FEED_TYPE.COMPANY_CARD, 'US', 'ccupload1');
        await waitFor(() => expect(Navigation.closeRHPFlow).toHaveBeenCalledTimes(1));
        expect(updateSelectedFeed).toHaveBeenCalledWith('ccupload1#123', 'policy1');
        mockOnyxState = createMock<MockOnyxState>({
            [ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER]: {
                [`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}123`]: {settings: {companyCards: {ccupload1: {country: 'US', linkedPolicyIDs: ['policy1']}}}},
            },
            [ONYXKEYS.COLLECTION.DOMAIN]: {
                [`${ONYXKEYS.COLLECTION.DOMAIN}123`]: {accountID: 123, [`${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}0` as const]: 777},
            },
        });
        rerender(React.cloneElement(page, {route: {...route}}));
        expect(linkCardFeedToPolicy).toHaveBeenCalledTimes(1);
    });

    it('requests and tracks the validate_account reason on WorkspaceExpensifyCardVerifyWorkAccountPage', () => {
        // Given the Expensify Card work account verification page is rendered
        render(
            <WorkspaceExpensifyCardVerifyWorkAccountPage
                route={{
                    key: 'expensify-card-verify',
                    name: SCREENS.WORKSPACE.EXPENSIFY_CARD_VERIFY_WORK_EMAIL,
                    params: {policyID: 'policy1', fundID: 123},
                }}
                navigation={createMock<PlatformStackNavigationProp<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.EXPENSIFY_CARD_VERIFY_WORK_EMAIL>>({})}
            />,
        );

        // When the page sends a security code
        const validateCodeContentProps = jest.mocked(ValidateCodeActionContent).mock.lastCall?.[0];
        validateCodeContentProps?.sendValidateCode();

        // Then it requests a validate_account code for the work email and passes the same reason to ValidateCodeActionContent
        expect(resendValidateCode).toHaveBeenCalledWith({reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.VALIDATE_ACCOUNT}, 'work@company.com');
        expect(validateCodeContentProps?.validateCodeReasonCode).toBe(COMMON_CONST.VALIDATE_CODE_REASONS.VALIDATE_ACCOUNT);
    });

    it('requests and tracks the validate_account reason on WorkspaceVerifyWorkAccountPage', () => {
        // Given the company card work account verification page is rendered
        render(
            <WorkspaceVerifyWorkAccountPage
                route={{
                    key: 'company-card-verify',
                    name: SCREENS.WORKSPACE.COMPANY_CARD_VERIFY_WORK_EMAIL,
                    params: {policyID: 'policy1', feed: '123_oauth.chase.com'},
                }}
                navigation={createMock<PlatformStackNavigationProp<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.COMPANY_CARD_VERIFY_WORK_EMAIL>>({})}
            />,
        );

        // When the page sends a security code
        const validateCodeContentProps = jest.mocked(ValidateCodeActionContent).mock.lastCall?.[0];
        validateCodeContentProps?.sendValidateCode();

        // Then it requests a validate_account code for the work email and passes the same reason to ValidateCodeActionContent
        expect(resendValidateCode).toHaveBeenCalledWith({reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.VALIDATE_ACCOUNT}, 'work@company.com');
        expect(validateCodeContentProps?.validateCodeReasonCode).toBe(COMMON_CONST.VALIDATE_CODE_REASONS.VALIDATE_ACCOUNT);
    });
});
