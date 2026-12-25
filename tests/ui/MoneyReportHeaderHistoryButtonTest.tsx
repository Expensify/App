import {fireEvent, render, screen} from '@testing-library/react-native';

import MoneyReportHeaderHistoryButton from '@components/MoneyReportHeaderHistoryButton';
import Text from '@components/Text';

import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';

import React from 'react';

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => (key === 'reportHistoryPage.title' ? 'Report history' : key)}));
jest.mock('@libs/Navigation/Navigation');

let mockIsInSidePanel = false;
let mockActiveRoute = '';
jest.mock('@hooks/useIsInSidePanel', () => () => mockIsInSidePanel);
jest.mock('@libs/Navigation/helpers/getActiveRoute', () => () => mockActiveRoute);

describe('MoneyReportHeaderHistoryButton', () => {
    it('reads the next step without its full stop before the comma', () => {
        // Given a next step message that ends with a full stop, as most of them do
        // When the status bar button renders it
        render(
            <MoneyReportHeaderHistoryButton
                reportID="1"
                message="Waiting for you to submit expenses."
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
            >
                <Text>Waiting for you to submit expenses.</Text>
            </MoneyReportHeaderHistoryButton>,
        );

        // Then a screen reader hears one clean pause, not "expenses., Report history"
        expect(screen.getByLabelText('Waiting for you to submit expenses, Report history')).toBeOnTheScreen();
    });

    it('also drops the full stop used by Japanese and Chinese next step messages', () => {
        // Given a Japanese next step message, which ends with the full-width full stop
        // When the status bar button renders it
        render(
            <MoneyReportHeaderHistoryButton
                reportID="1"
                message="経費の提出を待っています。"
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
            >
                <Text>経費の提出を待っています。</Text>
            </MoneyReportHeaderHistoryButton>,
        );

        // Then the full stop is not read before the comma either
        expect(screen.getByLabelText('経費の提出を待っています, Report history')).toBeOnTheScreen();
    });

    it.each([
        ['on its own screen', false, 'r/1'],
        ['in the Help side panel over another report', true, 'r/9999'],
    ])('opens the history of its report %s', (_, isInSidePanel, activeRoute) => {
        // Given the report is shown there, so the active route may belong to another report
        mockIsInSidePanel = isInSidePanel;
        mockActiveRoute = activeRoute;
        render(
            <MoneyReportHeaderHistoryButton
                reportID="1"
                message="Waiting for you to submit expenses."
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
            >
                <Text>Waiting for you to submit expenses.</Text>
            </MoneyReportHeaderHistoryButton>,
        );

        // When the status bar button is pressed
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON));

        // Then the history page opens for the button's report
        expect(Navigation.navigate).toHaveBeenLastCalledWith('r/1/history');
    });
});
