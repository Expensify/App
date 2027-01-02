import {act, render} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import MoneyReportHeaderSecondaryActions from '@components/MoneyReportHeaderActions/MoneyReportHeaderSecondaryActions';
import MoneyReportHeaderKYCDropdown from '@components/MoneyReportHeaderKYCDropdown';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {PaymentAnimationsProvider} from '@components/PaymentAnimationsContext';

import {IsInPreloadedTabContext} from '@hooks/useIsInPreloadedTab';

import ONYXKEYS from '@src/ONYXKEYS';

import type * as ReactNavigationNative from '@react-navigation/native';
import type {ReactNode} from 'react';

import React, {useLayoutEffect, useState} from 'react';
import {Freeze} from 'react-freeze';
import Onyx from 'react-native-onyx';

import {createExpenseReport} from '../../utils/collections/reports';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const REPORT_ID = '1001';

// The global mock never freezes, so it would hide the bug.
jest.unmock('react-freeze');

// The preloaded tab mounts its header before navigation gives it focus.
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigationNative>('@react-navigation/native'),
    useIsFocused: () => false,
}));

// Mocked so the test can tell the real menu from the placeholder button.
jest.mock('@components/MoneyReportHeaderKYCDropdown', () => jest.fn(() => null));

function PreloadedTab({children}: {children: ReactNode}) {
    const [isFrozen, setIsFrozen] = useState(false);

    useLayoutEffect(() => {
        // On web a preloaded tab freezes after its first render, before deferred content can mount.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setIsFrozen(true);
    }, []);

    return (
        <Freeze freeze={isFrozen}>
            <IsInPreloadedTabContext.Provider value>{children}</IsInPreloadedTabContext.Provider>
        </Freeze>
    );
}

describe('MoneyReportHeaderSecondaryActions in a preloaded tab', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, createExpenseReport(Number(REPORT_ID)));
            await waitForBatchedUpdates();
        });
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdates();
        });
    });

    it('mounts the menu before the tab is opened', async () => {
        // Given an Inbox tab that preloads an expense report and freezes after its first render
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <PaymentAnimationsProvider
                    reportID={REPORT_ID}
                    hasPrimaryAction={false}
                >
                    <PreloadedTab>
                        <MoneyReportHeaderSecondaryActions
                            reportID={REPORT_ID}
                            primaryAction=""
                        />
                    </PreloadedTab>
                </PaymentAnimationsProvider>
            </ComposeProviders>,
        );

        // When pending work settles while the user stays on another tab
        await act(waitForBatchedUpdates);

        // Then the menu is already mounted, so the tap that opens the tab doesn't pay for it
        expect(MoneyReportHeaderKYCDropdown).toHaveBeenCalled();
    });
});
