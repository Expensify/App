import {render, screen} from '@testing-library/react-native';

import AnchorPressOverrideContext from '@components/HTMLEngineProvider/HTMLRenderers/AnchorPressOverrideContext';
import PendingCardSubmitBlockPrompt from '@components/PendingCardSubmitBlockPrompt';
import RenderHTML from '@components/RenderHTML';

import Navigation from '@libs/Navigation/Navigation';

import {updateSelectedFeed} from '@userActions/Card';

import CONST from '@src/CONST';
import mockTranslations from '@src/languages/en';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Card, Policy, Transaction} from '@src/types/onyx';

import type {OnyxStateView} from 'react-native-onyx';

import React from 'react';

import createMock from '../utils/createMock';

const mockCloseModal = jest.fn();
const mockReact = React;
const mockAnchorPressOverrideContext = AnchorPressOverrideContext;
let mockGetAnchorPressOverride: ((href: string) => (() => void) | undefined) | undefined;
let mockValues: Record<string, unknown>;
const mockState = new Proxy(createMock<OnyxStateView>({}), {get: (_target, key: string) => mockValues[key]});
jest.mock('@hooks/useOnyxState', () => (selector: (state: OnyxStateView) => unknown) => selector(mockState));
jest.mock('@hooks/useConfirmModal', () => () => ({closeModal: mockCloseModal}));
jest.mock('@hooks/useEnvironment', () => () => ({environmentURL: 'https://new.expensify.com'}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useLocalize', () => () => ({
    translate: (key: string, url: string) => {
        switch (key) {
            case 'iou.error.pendingStatementCardExpensesDescription':
                return mockTranslations.iou.error.pendingStatementCardExpensesDescription;
            case 'iou.error.pendingStatementCardExpensesMarkAsDoneDescription':
                return mockTranslations.iou.error.pendingStatementCardExpensesMarkAsDoneDescription;
            case 'iou.error.pendingStatementCardExpensesAskAdminDescription':
                return mockTranslations.iou.error.pendingStatementCardExpensesAskAdminDescription;
            case 'iou.error.pendingStatementCardExpensesAskAdminMarkAsDoneDescription':
                return mockTranslations.iou.error.pendingStatementCardExpensesAskAdminMarkAsDoneDescription;
            case 'iou.error.pendingStatementCardExpensesFixConnectionDescription':
                return mockTranslations.iou.error.pendingStatementCardExpensesFixConnectionDescription(url);
            case 'iou.error.pendingStatementCardExpensesFixConnectionMarkAsDoneDescription':
                return mockTranslations.iou.error.pendingStatementCardExpensesFixConnectionMarkAsDoneDescription(url);
            default:
                throw new Error(`Unexpected translation: ${key}`);
        }
    },
}));
jest.mock('@components/RenderHTML', () =>
    jest.fn(() => {
        mockGetAnchorPressOverride = mockReact.useContext(mockAnchorPressOverrideContext);
        return null;
    }),
);
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn()}));
jest.mock('@userActions/Card', () => ({updateSelectedFeed: jest.fn()}));

const bank = CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT;
const card = createMock<Card>({cardID: 123, fundID: '1234', bank, domainName: 'example.com', lastScrapeResult: 0});
const pending = createMock<Transaction>({transactionID: 'pending', cardID: card.cardID, managedCard: true, status: CONST.TRANSACTION.STATUS.PENDING});
const policy: Policy = {id: 'WS', name: 'Workspace', role: CONST.POLICY.ROLE.ADMIN, type: CONST.POLICY.TYPE.TEAM, owner: 'admin@test.com', outputCurrency: 'USD'};

describe.each([false, true])('PendingCardSubmitBlockPrompt (mark as done: %s)', (shouldShowMarkAsDoneCopy) => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockGetAnchorPressOverride = undefined;
        mockValues = {
            [ONYXKEYS.CARD_LIST]: {[card.cardID]: card},
            [ONYXKEYS.COLLECTION.POLICY]: {[`${ONYXKEYS.COLLECTION.POLICY}WS`]: policy},
            [ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER]: {
                [`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}1234`]: {settings: {companyCardNicknames: {}, companyCards: {[bank]: {linkedPolicyIDs: ['WS']}}}},
            },
            [ONYXKEYS.SESSION]: {email: 'admin@test.com'},
        };
    });

    it('asks the submitter to wait when the affected card is connected, ignoring unrelated broken cards', () => {
        // Given a healthy affected card and an unrelated broken card
        const unrelatedCardID = 456;
        mockValues = {...mockValues, [ONYXKEYS.CARD_LIST]: {[card.cardID]: card, [unrelatedCardID]: {...card, cardID: unrelatedCardID, lastScrapeResult: 438}}};

        // When opening the blocked submission dialog
        render(
            <PendingCardSubmitBlockPrompt
                transactions={[pending]}
                shouldShowMarkAsDoneCopy={shouldShowMarkAsDoneCopy}
            />,
        );

        // Then no unrelated feed is offered for repair
        expect(
            screen.getByText(
                shouldShowMarkAsDoneCopy ? mockTranslations.iou.error.pendingStatementCardExpensesMarkAsDoneDescription : mockTranslations.iou.error.pendingStatementCardExpensesDescription,
            ),
        ).toBeTruthy();
        expect(RenderHTML).not.toHaveBeenCalled();
    });

    it.each([CONST.POLICY.ROLE.USER, CONST.POLICY.ROLE.AUDITOR])('asks a workspace admin when the submitter is a %s', (role) => {
        // Given a broken affected card whose feed the submitter cannot manage
        mockValues = {
            ...mockValues,
            [ONYXKEYS.CARD_LIST]: {[card.cardID]: {...card, lastScrapeResult: 438}},
            [ONYXKEYS.COLLECTION.POLICY]: {[`${ONYXKEYS.COLLECTION.POLICY}WS`]: {...policy, role}},
        };

        // When opening the blocked submission dialog
        render(
            <PendingCardSubmitBlockPrompt
                transactions={[pending]}
                shouldShowMarkAsDoneCopy={shouldShowMarkAsDoneCopy}
            />,
        );

        // Then the guidance has no unusable management link
        expect(
            screen.getByText(
                shouldShowMarkAsDoneCopy
                    ? mockTranslations.iou.error.pendingStatementCardExpensesAskAdminMarkAsDoneDescription
                    : mockTranslations.iou.error.pendingStatementCardExpensesAskAdminDescription,
            ),
        ).toBeTruthy();
        expect(RenderHTML).not.toHaveBeenCalled();
    });

    it('selects the affected feed before navigating, including for a card admin', () => {
        // Given a broken domain feed that a card admin can manage
        mockValues = {
            ...mockValues,
            [ONYXKEYS.CARD_LIST]: {[card.cardID]: {...card, lastScrapeResult: 438}},
            [ONYXKEYS.COLLECTION.POLICY]: {[`${ONYXKEYS.COLLECTION.POLICY}WS`]: {...policy, type: CONST.POLICY.TYPE.CORPORATE, role: CONST.POLICY.ROLE.CARD_ADMIN}},
        };
        render(
            <PendingCardSubmitBlockPrompt
                transactions={[pending]}
                shouldShowMarkAsDoneCopy={shouldShowMarkAsDoneCopy}
            />,
        );
        const props = jest.mocked(RenderHTML).mock.calls.at(-1)?.at(0);
        const companyCardsURL = `https://new.expensify.com/${ROUTES.WORKSPACE_COMPANY_CARDS.getRoute('WS')}`;
        expect(props?.html).toBe(
            shouldShowMarkAsDoneCopy
                ? mockTranslations.iou.error.pendingStatementCardExpensesFixConnectionMarkAsDoneDescription(companyCardsURL)
                : mockTranslations.iou.error.pendingStatementCardExpensesFixConnectionDescription(companyCardsURL),
        );
        expect(props?.onLinkPress).toBeUndefined();
        expect(mockGetAnchorPressOverride?.('https://example.com')).toBeUndefined();
        expect(mockCloseModal).not.toHaveBeenCalled();
        expect(updateSelectedFeed).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();

        // When the submitter follows Company cards
        const onPress = mockGetAnchorPressOverride?.(companyCardsURL);
        expect(onPress).toBeDefined();
        onPress?.();

        // Then the modal closes and the correct feed is selected before navigation
        expect(mockCloseModal).toHaveBeenCalledWith();
        expect(updateSelectedFeed).toHaveBeenCalledWith(`${bank}#1234`, 'WS');
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_COMPANY_CARDS.getRoute('WS'));
        expect(mockCloseModal.mock.invocationCallOrder.at(0)).toBeLessThan(jest.mocked(updateSelectedFeed).mock.invocationCallOrder.at(0) ?? 0);
        expect(jest.mocked(updateSelectedFeed).mock.invocationCallOrder.at(0)).toBeLessThan(jest.mocked(Navigation.navigate).mock.invocationCallOrder.at(0) ?? 0);
    });

    it('keeps non-linked guidance when the feed workspace is unavailable', () => {
        // Given a disconnected card but no locally resolved workspace
        mockValues = {...mockValues, [ONYXKEYS.CARD_LIST]: {[card.cardID]: {...card, lastScrapeResult: 438}}, [ONYXKEYS.COLLECTION.POLICY]: {}};

        // When opening the blocked submission dialog
        render(
            <PendingCardSubmitBlockPrompt
                transactions={[pending]}
                shouldShowMarkAsDoneCopy={shouldShowMarkAsDoneCopy}
            />,
        );

        // Then the report remains blocked without offering a dead link
        expect(
            screen.getByText(
                shouldShowMarkAsDoneCopy
                    ? mockTranslations.iou.error.pendingStatementCardExpensesAskAdminMarkAsDoneDescription
                    : mockTranslations.iou.error.pendingStatementCardExpensesAskAdminDescription,
            ),
        ).toBeTruthy();
        expect(RenderHTML).not.toHaveBeenCalled();
    });
});
