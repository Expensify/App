import {act, render} from '@testing-library/react-native';

import type * as OnyxListItemProviderModule from '@components/OnyxListItemProvider';
import ValidateCodeActionContent from '@components/ValidateCodeActionModal/ValidateCodeActionContent';

import {requestValidateCodeAction} from '@libs/actions/User';

import IssueNewCardConfirmValidateCodePage from '@pages/workspace/expensifyCard/issueNew/IssueNewCardConfirmValidateCodePage';

import {issueExpensifyCard} from '@userActions/Card';

import CONST from '@src/CONST';
import type * as OnyxKeysModule from '@src/ONYXKEYS';
import type {IssueNewCardData} from '@src/types/onyx/Card';

import type {PropsWithChildren} from 'react';

import {CONST as COMMON_CONST} from 'expensify-common';
import React from 'react';

const POLICY_ID = 'policy1';
const DEFAULT_FUND_ID = 123;
const VALIDATE_CODE = '123456';

let mockIssueNewCard: {data?: Partial<IssueNewCardData>; isLoading?: boolean} | undefined;
let mockPrimaryLogin: string | undefined;
let mockSessionEmail: string | undefined;

jest.mock('@components/ValidateCodeActionModal/ValidateCodeActionContent', () => jest.fn(() => null));
jest.mock('@pages/workspace/AccessOrNotFoundWrapper', () => jest.fn(({children}: PropsWithChildren) => children));
jest.mock('@components/OnyxListItemProvider', () => ({
    ...jest.requireActual<typeof OnyxListItemProviderModule>('@components/OnyxListItemProvider'),
    usePersonalDetails: jest.fn(() => ({})),
}));

jest.mock('@hooks/useDefaultFundID', () => jest.fn(() => DEFAULT_FUND_ID));
jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => ''));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
jest.mock('@hooks/useOnyx', () => {
    const onyxKeys = jest.requireActual<typeof OnyxKeysModule>('@src/ONYXKEYS').default;
    return jest.fn((key: string, options?: {selector?: (session: {email: string | undefined}) => unknown}) => {
        if (key === onyxKeys.ACCOUNT) {
            return [{primaryLogin: mockPrimaryLogin}];
        }
        if (key === onyxKeys.SESSION) {
            return [options?.selector?.({email: mockSessionEmail})];
        }
        if (typeof key === 'string' && key.startsWith(onyxKeys.COLLECTION.RAM_ONLY_ISSUE_NEW_EXPENSIFY_CARD)) {
            return [mockIssueNewCard];
        }
        return [undefined];
    });
});

jest.mock('@libs/Navigation/Navigation', () => ({goBack: jest.fn(), navigate: jest.fn(), closeRHPFlow: jest.fn()}));
jest.mock('@libs/actions/User', () => ({requestValidateCodeAction: jest.fn()}));
jest.mock('@userActions/Card', () => ({
    clearIssueNewCardError: jest.fn(),
    clearIssueNewCardFlow: jest.fn(),
    issueExpensifyCard: jest.fn(),
}));

type MockValidateCodeActionContentProps = {
    handleSubmitForm: (validateCode: string) => void;
};

function renderPage() {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- test-only route stub. The page only reads route.params.policyID
    const props = {
        route: {params: {policyID: POLICY_ID}},
    } as unknown as React.ComponentProps<typeof IssueNewCardConfirmValidateCodePage>;
    return render(<IssueNewCardConfirmValidateCodePage {...props} />);
}

describe('IssueNewCardConfirmValidateCodePage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockPrimaryLogin = undefined;
        mockSessionEmail = undefined;
    });

    it.each([
        {primaryLogin: 'admin@example.com', email: 'admin@example.com'},
        {primaryLogin: '', email: 'session@example.com'},
    ])('requests the card-issuance code at $email', ({primaryLogin, email}) => {
        // Given an admin issuing a card to someone else. The admin can lack a primary contact.
        mockPrimaryLogin = primaryLogin;
        mockSessionEmail = 'session@example.com';
        mockIssueNewCard = {data: {assigneeEmail: 'assignee@example.com', cardType: CONST.EXPENSIFY_CARD.CARD_TYPE.PHYSICAL}};
        renderPage();

        // When the confirmation screen requests a code.
        act(() => jest.mocked(ValidateCodeActionContent).mock.lastCall?.[0].sendValidateCode());

        // Then the request goes to the admin and keeps the card-issuance reason.
        expect(requestValidateCodeAction).toHaveBeenCalledWith({email, reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.ISSUE_CARD});
    });

    it('lets the backend resolve the feed country when issuing a physical card without any beta', () => {
        // Given a physical card draft on an account that holds no betas
        const data: Partial<IssueNewCardData> = {
            assigneeEmail: 'assignee@example.com',
            cardType: CONST.EXPENSIFY_CARD.CARD_TYPE.PHYSICAL,
            limit: 100,
            limitType: CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY,
            cardTitle: 'Card',
        };
        mockIssueNewCard = {data};
        renderPage();

        // When the admin submits the magic code
        const mockedContent = jest.mocked(ValidateCodeActionContent);
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the mock receives the page's real props
        const {handleSubmitForm} = mockedContent.mock.lastCall?.[0] as unknown as MockValidateCodeActionContentProps;
        act(() => {
            handleSubmitForm(VALIDATE_CODE);
        });

        // Then the request carries no feed country so the backend picks the domain's provisioned program
        expect(issueExpensifyCard).toHaveBeenCalledWith(DEFAULT_FUND_ID, POLICY_ID, VALIDATE_CODE, undefined, data);
    });
});
