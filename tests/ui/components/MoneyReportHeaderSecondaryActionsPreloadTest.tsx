/** The "More" menu is expensive to mount, so a preloaded Inbox tab must have it ready before the user opens the tab. */
import {act, render} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import MoneyReportHeaderSecondaryActions from '@components/MoneyReportHeaderActions/MoneyReportHeaderSecondaryActions';
import MoneyReportHeaderKYCDropdown from '@components/MoneyReportHeaderKYCDropdown';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {PaymentAnimationsProvider} from '@components/PaymentAnimationsContext';

import {IsInPreloadedTabContext} from '@hooks/useIsInPreloadedTab';

import ONYXKEYS from '@src/ONYXKEYS';

import type {ReactNode} from 'react';

import React, {useLayoutEffect, useState} from 'react';
import {Freeze} from 'react-freeze';
import Onyx from 'react-native-onyx';

import {createExpenseReport} from '../../utils/collections/reports';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const REPORT_ID = '1001';

// The global mock never freezes, and the freeze is what kept the deferred menu from mounting.
jest.unmock('react-freeze');

// Stands in for the real menu, so the test can tell it apart from the placeholder button.
jest.mock('@components/MoneyReportHeaderKYCDropdown', () => jest.fn(() => null));

/** Behaves like the Inbox tab on web: preloaded, it renders once in the background and freezes right after. */
function PreloadedTab({children}: {children: ReactNode}) {
    const [isFrozen, setIsFrozen] = useState(false);

    useLayoutEffect(() => {
        // The freeze has to come after the first render but before a deferred menu mounts, like it does in the app.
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
        // Given an Inbox tab preloaded in the background with an expense report in it, which freezes right after its first render
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, PaymentAnimationsProvider]}>
                <PreloadedTab>
                    <MoneyReportHeaderSecondaryActions
                        reportID={REPORT_ID}
                        primaryAction=""
                    />
                </PreloadedTab>
            </ComposeProviders>,
        );

        // When all pending work settles while the user stays on another tab
        await act(waitForBatchedUpdates);

        // Then the menu is already mounted, so the tap that opens the tab doesn't have to pay for it
        expect(MoneyReportHeaderKYCDropdown).toHaveBeenCalled();
    });
});
