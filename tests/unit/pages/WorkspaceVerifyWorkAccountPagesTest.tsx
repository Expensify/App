import {render} from '@testing-library/react-native';

import ValidateCodeActionContent from '@components/ValidateCodeActionModal/ValidateCodeActionContent';

import type {PlatformStackNavigationProp} from '@navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@navigation/types';

import WorkspaceVerifyWorkAccountPage from '@pages/workspace/companyCards/WorkspaceVerifyWorkAccountPage';
import WorkspaceExpensifyCardVerifyWorkAccountPage from '@pages/workspace/expensifyCard/WorkspaceExpensifyCardVerifyWorkAccountPage';

import {resendValidateCode} from '@userActions/User';

import SCREENS from '@src/SCREENS';

import type {ReactNode} from 'react';

import {CONST as COMMON_CONST} from 'expensify-common';
import React from 'react';

import createMock from '../../utils/createMock';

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
jest.mock('@hooks/useOnyx', () => () => [undefined]);
jest.mock('@hooks/usePrimaryContactMethod', () => () => 'work@company.com');
jest.mock('@hooks/useCardFeedsForActivePolicies', () => () => ({cardFeedsByPolicy: {}}));
jest.mock('@libs/CardFeedUtils', () => ({
    getFeedInfo: jest.fn(() => undefined),
}));
jest.mock('@libs/CardUtils', () => ({
    getCardFeedWithDomainID: jest.fn(),
}));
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
}));
jest.mock('@libs/actions/Card', () => ({
    updateSelectedExpensifyCardFeed: jest.fn(),
}));
jest.mock('@userActions/Policy/Policy', () => ({
    clearGetAccessiblePoliciesErrors: jest.fn(),
    validateUserAndGetAccessiblePolicies: jest.fn(),
}));

describe('Workspace work account verification pages', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('requests and tracks the validate_account reason on WorkspaceExpensifyCardVerifyWorkAccountPage', () => {
        // Given the Expensify Card work account verification page is rendered
        render(
            <WorkspaceExpensifyCardVerifyWorkAccountPage
                route={{
                    key: 'expensify-card-verify',
                    name: SCREENS.WORKSPACE.EXPENSIFY_CARD_VERIFY_WORK_EMAIL,
                    params: {policyID: 'policy1', fundID: '123'},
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
