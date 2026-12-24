import {act, render, screen, within} from '@testing-library/react-native';

import useConciergeAskState from '@hooks/useConciergeAskState';
import useIsFinancialReportOrExpenseThread from '@hooks/useIsFinancialReportOrExpenseThread';

import ReportKeyboardAvoidingView, {ReportStationaryOverlay} from '@pages/inbox/report/ReportKeyboardAvoidingView';

import ONYXKEYS from '@src/ONYXKEYS';

import {useIsFocused} from '@react-navigation/native';
import React from 'react';
import {View} from 'react-native';
import {KeyboardController} from 'react-native-keyboard-controller';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const REPORT_ID = '1';
const CHAT_STATE = {shouldShowWelcome: false, shouldCenterWelcomeWithComposer: false, isHistoryExpanded: false, hasUnreadMessageFromOthers: false};

jest.mock('@react-navigation/native', () => ({...jest.requireActual<Record<string, unknown>>('@react-navigation/native'), useIsFocused: jest.fn(() => true)}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useIsFinancialReportOrExpenseThread', () => jest.fn(() => false));
jest.mock('@hooks/useConciergeAskState', () => jest.fn(() => ({shouldShowWelcome: false})));

function getReport() {
    return (
        <ReportKeyboardAvoidingView reportID={REPORT_ID}>
            <View testID="message" />
            <ReportStationaryOverlay>
                <View testID="overlay" />
            </ReportStationaryOverlay>
        </ReportKeyboardAvoidingView>
    );
}

async function renderReport() {
    render(getReport());
    await waitForBatchedUpdatesWithAct();
}

describe('ReportKeyboardAvoidingView', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    afterEach(async () => {
        jest.mocked(useIsFinancialReportOrExpenseThread).mockReturnValue(false);
        jest.mocked(useConciergeAskState).mockReturnValue(CHAT_STATE);
        jest.mocked(useIsFocused).mockReturnValue(true);
        jest.mocked(KeyboardController.isVisible).mockReturnValue(false);
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('moves a chat in one piece', async () => {
        await renderReport();

        expect(screen.UNSAFE_getByProps({behavior: 'translate-with-padding'})).toBeTruthy();
    });

    it('ignores the keyboard while another screen covers the report', async () => {
        jest.mocked(useIsFocused).mockReturnValue(false);

        await renderReport();

        expect(screen.UNSAFE_getByProps({behavior: 'translate-with-padding', enabled: false})).toBeTruthy();
    });

    it('follows the keyboard until it closes when the report is left with the keyboard open', async () => {
        await renderReport();
        jest.mocked(KeyboardController.isVisible).mockReturnValue(true);
        jest.mocked(useIsFocused).mockReturnValue(false);

        screen.rerender(getReport());

        expect(screen.UNSAFE_getByProps({behavior: 'translate-with-padding', enabled: true})).toBeTruthy();
    });

    it('keeps the overlay in place while the messages move', async () => {
        await renderReport();

        const movingView = within(screen.UNSAFE_getByProps({behavior: 'translate-with-padding'}));

        expect(movingView.getByTestId('message')).toBeTruthy();
        expect(movingView.queryByTestId('overlay')).toBeNull();
        expect(screen.getByTestId('overlay')).toBeTruthy();
    });

    it('resizes an expense report', async () => {
        jest.mocked(useIsFinancialReportOrExpenseThread).mockReturnValue(true);

        await renderReport();

        expect(screen.UNSAFE_getByProps({behavior: 'padding'})).toBeTruthy();
    });

    it('resizes the Concierge welcome screen', async () => {
        jest.mocked(useConciergeAskState).mockReturnValue({...CHAT_STATE, shouldShowWelcome: true});

        await renderReport();

        expect(screen.UNSAFE_getByProps({behavior: 'padding'})).toBeTruthy();
    });

    it('resizes a chat with a full-size composer', async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE}${REPORT_ID}`, true);

        await renderReport();

        expect(screen.UNSAFE_getByProps({behavior: 'padding'})).toBeTruthy();
    });
});
