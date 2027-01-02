import {act, renderHook} from '@testing-library/react-native';

import {changeTransactionsReport} from '@libs/actions/Transaction';

import useReportSelectionActions from '@pages/iou/request/step/IOURequestStepReport/hooks/useReportSelectionActions';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CardList, Report, Transaction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const CARD_ID = 999;

jest.mock('@components/Search/SearchContext', () => ({useSearchSelectionActions: () => ({removeTransaction: jest.fn()})}));
jest.mock('@hooks/useChangeTransactionsReportReports', () => ({__esModule: true, default: () => ({})}));
jest.mock('@hooks/useCurrencyList', () => ({useCurrencyListActions: () => ({getCurrencyDecimals: () => 2, getCurrencySymbol: () => '$'})}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({__esModule: true, default: () => ({accountID: 3, email: 'review@example.test'})}));
jest.mock('@hooks/useDelegateAccountID', () => ({__esModule: true, default: () => undefined}));
jest.mock('@hooks/useOnyx', () => ({__esModule: true, default: () => [undefined]}));
jest.mock('@hooks/usePermissions', () => ({__esModule: true, default: () => ({isBetaEnabledOrUnknown: () => false})}));
jest.mock('@hooks/usePersonalDetailByLogin', () => ({useGetPersonalDetailsByLogin: () => () => ({})}));
jest.mock('@libs/actions/IOU/MoneyRequest', () => ({setCustomUnitID: jest.fn(), setCustomUnitRateID: jest.fn(), setDraftHasUserEdits: jest.fn()}));
jest.mock('@libs/actions/IOU/PerDiem', () => ({clearSubrates: jest.fn()}));
jest.mock('@libs/actions/Transaction', () => ({changeTransactionsReport: jest.fn(), setTransactionReport: jest.fn()}));
jest.mock('@libs/Navigation/TransitionTracker', () => ({__esModule: true, default: {runAfterTransitions: ({callback}: {callback: () => void}) => callback()}}));
jest.mock('@libs/PolicyUtils', () => ({getPerDiemCustomUnit: () => undefined}));
jest.mock('@libs/ReportUtils', () => ({getReportOrDraftReport: () => undefined}));

describe('useReportSelectionActions', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it.each(['move', 'remove'] as const)('keeps ownership separate from workspace card identity when choosing %s', async (operation) => {
        // Given a feed card absent from the current user's card list, opened through the expense's report picker.
        const cards = createMock<CardList>({[CARD_ID]: {cardID: CARD_ID, accountID: 200, bank: CONST.EXPENSIFY_CARD.BANK}});
        await Onyx.set(ONYXKEYS.CARD_LIST, {});
        await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}123_feed`, cards);
        const transaction = createMock<Transaction>({transactionID: '1', reportID: '901', cardID: 999});
        const {result} = renderHook(() =>
            useReportSelectionActions({
                transaction,
                transactions: [transaction],
                allPolicies: {},
                perDiemOriginalPolicy: undefined,
                isPerDiemTransaction: false,
                isEditing: true,
                isASAPSubmitBetaEnabled: false,
                session: {accountID: 3, email: 'review@example.test'},
                personalPolicyID: undefined,
                handleGoBack: jest.fn(),
                shouldWriteAfterTransition: false,
            }),
        );

        // When either report-picker action builds the real move request.
        await act(async () => {
            if (operation === 'move') {
                await result.current.handleRegularReportSelection({value: '902', keyForList: '902'}, createMock<Report>({reportID: '902'}));
            } else {
                await result.current.removeFromReport();
            }
        });

        // Then Search receives the cardholder without treating the workspace card as owned by the acting user.
        expect(changeTransactionsReport).toHaveBeenCalledWith(expect.objectContaining({cardList: {}, searchCardList: cards}));
    });
});
