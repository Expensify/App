/**
 * Verifies split-by-date 30-day limit validation across a fall-back DST transition.
 * @jest-environment ./jest/TimezoneEnvironment.ts
 * @jest-environment-options {"timezone": "America/Los_Angeles"}
 */
import {render} from '@testing-library/react-native';

import FormProvider from '@components/Form/FormProvider';

import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {MoneyRequestNavigatorParamList} from '@libs/Navigation/types';

import DynamicSplitExpenseCreateDateRangePage from '@pages/iou/DynamicSplitExpenseCreateDateRangePage';

import SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/SplitExpenseEditDateForm';

import React from 'react';

import createMock from '../utils/createMock';

jest.mock('@components/Form/FormProvider', () => jest.fn(() => null));
jest.mock('@components/Form/InputWrapper', () => () => null);
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => () => null);
jest.mock(
    '@components/BlockingViews/FullPageNotFoundView',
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
jest.mock('@components/Search/SearchContext', () => ({
    useSearchResultsContext: () => ({currentSearchResults: undefined}),
}));
jest.mock('@hooks/useAllTransactions', () => () => ({}));
jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListActions: () => ({getCurrencySymbol: () => '$', getCurrencyDecimals: () => 2}),
}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({login: 'user@example.com', accountID: 1}));
jest.mock('@hooks/useDynamicBackPath', () => () => '');
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useOnyx', () => () => [undefined]);
jest.mock('@hooks/usePersonalDetails', () => ({
    useAllPersonalDetails: () => [undefined],
}));
jest.mock('@hooks/usePersonalPolicy', () => () => undefined);
jest.mock('@hooks/useReportOrReportDraft', () => () => undefined);
jest.mock('@hooks/useSplitEffectivePolicy', () => () => undefined);
jest.mock('@hooks/useSubmittedAndForwardedReportActions', () => () => undefined);
jest.mock('@hooks/useThemeStyles', () => () => ({flex1: {}, flexGrow1: {}, ph5: {}}));
jest.mock('@libs/ReportSecondaryActionUtils', () => ({isSplitAction: () => true}));

type PageProps = PlatformStackScreenProps<MoneyRequestNavigatorParamList, typeof SCREENS.MONEY_REQUEST.DYNAMIC_SPLIT_EXPENSE_CREATE_DATE_RANGE>;

const mockTranslate = (key: string) => key;

describe('DynamicSplitExpenseCreateDateRangePage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('rejects a 31-day date range that crosses a fall-back DST transition instead of letting it bypass the 30-split limit', () => {
        render(
            <DynamicSplitExpenseCreateDateRangePage
                route={createMock<PageProps['route']>({
                    name: SCREENS.MONEY_REQUEST.DYNAMIC_SPLIT_EXPENSE_CREATE_DATE_RANGE,
                    params: {splitReportID: '123', originalTransactionID: '456'},
                })}
                navigation={createMock<PageProps['navigation']>()}
            />,
        );

        const validate = jest.mocked(FormProvider).mock.lastCall?.[0].validate;
        expect(validate).toBeDefined();

        // 31 inclusive calendar days across US fall-back DST (Nov 1 -> Dec 1) exceeds CONST.IOU.SPLITS_LIMIT (30)
        expect(validate?.({[INPUT_IDS.START_DATE]: '2026-11-01', [INPUT_IDS.END_DATE]: '2026-12-01'}, mockTranslate)).toEqual({
            [INPUT_IDS.END_DATE]: 'iou.error.dateRangeExceedsMaxDays',
        });

        // 30 inclusive calendar days across fall-back DST (Nov 1 -> Nov 30) is within the 30-split limit
        expect(validate?.({[INPUT_IDS.START_DATE]: '2026-11-01', [INPUT_IDS.END_DATE]: '2026-11-30'}, mockTranslate)).toEqual({});
    });
});
