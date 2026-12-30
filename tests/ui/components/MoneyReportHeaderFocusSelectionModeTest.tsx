import {act, render} from '@testing-library/react-native';

import HeaderWithBackButton from '@components/HeaderWithBackButton';
import MoneyReportHeader from '@components/MoneyReportHeader';
import MoneyReportHeaderMoreContent from '@components/MoneyReportHeaderMoreContent';
import {usePaymentAnimationsContext} from '@components/PaymentAnimationsContext';

import useOnyx from '@hooks/useOnyx';
import useTransactionsAndViolationsForReport from '@hooks/useTransactionsAndViolationsForReport';

import {turnOffMobileSelectionMode} from '@libs/actions/MobileSelectionMode';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {UseOnyxResult} from 'react-native-onyx';

import {useIsFocused} from '@react-navigation/native';
import React from 'react';

import createRandomTransaction from '../../utils/collections/transaction';

const TEST_REPORT_ID = '1001';

const report = {
    reportID: TEST_REPORT_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
} as Report;

const singleTransaction = {...createRandomTransaction(1), reportID: TEST_REPORT_ID, pendingAction: undefined};

function createOnyxResult<T>(value: NonNullable<T> | undefined): UseOnyxResult<T> {
    return [value, {status: 'loaded'}];
}

jest.mock('@react-navigation/native', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actualNavigation = jest.requireActual('@react-navigation/native');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actualNavigation,
        __esModule: true,
        useRoute: jest.fn(() => ({name: 'report', params: {}})),
        useIsFocused: jest.fn(() => true),
    };
});

jest.mock('@libs/actions/MobileSelectionMode', () => ({
    __esModule: true,
    turnOnMobileSelectionMode: jest.fn(),
    turnOffMobileSelectionMode: jest.fn(),
}));

jest.mock('@components/MoneyReportHeaderModals', () => ({__esModule: true, default: jest.fn(({children}: {children: React.ReactNode}) => children)}));
jest.mock('@components/HeaderWithBackButton', () => ({__esModule: true, default: jest.fn(() => null)}));
jest.mock('@components/MoneyReportHeaderActions', () => ({__esModule: true, default: jest.fn(() => null)}));
jest.mock('@components/MoneyReportHeaderMoreContent', () => ({__esModule: true, default: jest.fn(() => null)}));
jest.mock('@components/HeaderLoadingBar', () => ({__esModule: true, default: jest.fn(() => null)}));
jest.mock('@components/MoneyRequestReportView/MoneyRequestReportNavigation', () => ({__esModule: true, default: jest.fn(() => null)}));
jest.mock('@components/MoneyRequestReportView/MoneyRequestReportTransactionsNavigation', () => ({__esModule: true, default: jest.fn(() => null)}));
jest.mock('@components/Search/SearchContext', () => ({
    __esModule: true,
    useSearchSelectionActions: jest.fn(() => ({clearSelectedTransactions: jest.fn()})),
}));

jest.mock('@hooks/useMobileSelectionMode', () => ({__esModule: true, default: jest.fn(() => true)}));
jest.mock('@hooks/useReportPrimaryAction', () => ({__esModule: true, default: jest.fn(() => undefined)}));
jest.mock('@hooks/useThemeStyles', () => ({__esModule: true, default: jest.fn(() => ({}))}));
jest.mock('@hooks/useResponsiveLayout', () => ({
    __esModule: true,
    default: jest.fn(() => ({shouldUseNarrowLayout: true, isSmallScreenWidth: true, isMediumScreenWidth: false, isInLandscapeMode: false})),
}));
jest.mock('@hooks/useResponsiveLayoutOnWideRHP', () => ({
    __esModule: true,
    default: jest.fn(() => ({shouldUseNarrowLayout: true, isWideRHPDisplayedOnWideLayout: false, isSuperWideRHPDisplayedOnWideLayout: false})),
}));
jest.mock('@hooks/useTransactionsAndViolationsForReport', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@hooks/useOnyx', () => jest.fn());

const mockedUseOnyx = jest.mocked(useOnyx);
const mockedUseIsFocused = jest.mocked(useIsFocused);
const mockedUseTransactionsAndViolations = jest.mocked(useTransactionsAndViolationsForReport);
const mockedTurnOffMobileSelectionMode = jest.mocked(turnOffMobileSelectionMode);
const mockedHeaderWithBackButton = jest.mocked(HeaderWithBackButton);
const mockedMoreContent = jest.mocked(MoneyReportHeaderMoreContent);

describe('MoneyReportHeader mobile selection mode', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockedUseTransactionsAndViolations.mockReturnValue({transactions: {t1: singleTransaction}, violations: {}, isLoaded: true});
        mockedUseOnyx.mockImplementation((key) => {
            if (key === `${ONYXKEYS.COLLECTION.REPORT}${TEST_REPORT_ID}`) {
                return createOnyxResult<Report>(report);
            }
            return createOnyxResult(undefined);
        });
    });

    it('does not turn off selection mode while the report screen is not focused', () => {
        mockedUseIsFocused.mockReturnValue(false);

        render(
            <MoneyReportHeader
                reportID={TEST_REPORT_ID}
                onBackButtonPress={jest.fn()}
            />,
        );

        expect(mockedTurnOffMobileSelectionMode).not.toHaveBeenCalled();
    });

    it('does not turn off selection mode when the report changes behind a modal', () => {
        // Given an unfocused report with a modal using mobile selection mode.
        mockedUseIsFocused.mockReturnValue(false);
        const onBackButtonPress = jest.fn();
        const view = render(
            <MoneyReportHeader
                reportID={TEST_REPORT_ID}
                onBackButtonPress={onBackButtonPress}
            />,
        );

        // When the existing report screen switches to another report under the modal.
        view.rerender(
            <MoneyReportHeader
                reportID="1002"
                onBackButtonPress={onBackButtonPress}
            />,
        );

        // Then the header does not reset the modal's shared selection-mode flag.
        expect(mockedTurnOffMobileSelectionMode).not.toHaveBeenCalled();
    });

    it('drops header feedback when the same header switches to another report', () => {
        // Given a header showing feedback that is not tied to a workflow attempt (e.g. approval from the hold menu).
        let animations: ReturnType<typeof usePaymentAnimationsContext> | undefined;
        mockedMoreContent.mockImplementation(() => {
            animations = usePaymentAnimationsContext();
            return null;
        });
        const onBackButtonPress = jest.fn();
        const view = render(
            <MoneyReportHeader
                reportID={TEST_REPORT_ID}
                onBackButtonPress={onBackButtonPress}
            />,
        );
        act(() => {
            animations?.startApprovedAnimation();
        });
        expect(animations?.feedback?.type).toBe('approved');

        // When the screen opens another report in place (Home review auto-advance keeps the same header instance).
        view.rerender(
            <MoneyReportHeader
                reportID="1002"
                onBackButtonPress={onBackButtonPress}
            />,
        );

        // Then the next report starts without the previous report's feedback.
        expect(animations?.feedback).toBeUndefined();
    });

    it('turns off selection mode when focused with one or no visible transactions', () => {
        mockedUseIsFocused.mockReturnValue(true);

        render(
            <MoneyReportHeader
                reportID={TEST_REPORT_ID}
                onBackButtonPress={jest.fn()}
            />,
        );

        expect(mockedTurnOffMobileSelectionMode).toHaveBeenCalled();
    });

    it('renders the normal report header, not the selection header, while unfocused with selection mode on', () => {
        mockedUseIsFocused.mockReturnValue(false);

        render(
            <MoneyReportHeader
                reportID={TEST_REPORT_ID}
                onBackButtonPress={jest.fn()}
            />,
        );

        const headerProps = mockedHeaderWithBackButton.mock.calls.at(0)?.[0];
        expect(headerProps?.title).toBeUndefined();
        expect(headerProps?.report).toEqual(report);
    });

    it('renders the selection header when focused with selection mode on and multiple transactions', () => {
        mockedUseIsFocused.mockReturnValue(true);
        mockedUseTransactionsAndViolations.mockReturnValue({
            transactions: {t1: singleTransaction, t2: {...createRandomTransaction(2), reportID: TEST_REPORT_ID, pendingAction: undefined}},
            violations: {},
            isLoaded: true,
        });

        render(
            <MoneyReportHeader
                reportID={TEST_REPORT_ID}
                onBackButtonPress={jest.fn()}
            />,
        );

        const headerProps = mockedHeaderWithBackButton.mock.calls.at(0)?.[0];
        expect(headerProps?.title).toBeDefined();
        expect(headerProps?.report).toBeUndefined();
        expect(mockedTurnOffMobileSelectionMode).not.toHaveBeenCalled();
    });
});
