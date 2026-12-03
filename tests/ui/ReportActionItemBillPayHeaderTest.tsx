import {act, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import ReportActionItem from '@pages/inbox/report/ReportActionItem';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type ReactNative from 'react-native';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomTransaction from '../utils/collections/transaction';
import {getFakeReportAction} from '../utils/ReportTestUtils';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@pages/inbox/report/ReportActionItemContentCreated', () => {
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');
    return () => <Text>Bill pay report header</Text>;
});

const bill: Report = {reportID: '9876', type: CONST.REPORT.TYPE.BILL};
const createdAction = getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.CREATED, reportID: bill.reportID});

beforeAll(() => {
    Onyx.init({keys: ONYXKEYS});
    initOnyxDerivedValues();
});

it('shows the bill pay header on the creation row once the bill has a single expense', async () => {
    // Given a bill with no expenses, which renders as a table view with its own header
    render(
        <NavigationContainer>
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <ReportActionItem
                    reportsParentHierarchy={undefined}
                    chatReport={undefined}
                    report={bill}
                    transactionThreadReport={undefined}
                    parentReportAction={undefined}
                    action={createdAction}
                    displayAsGroup={false}
                    shouldDisplayNewMarker={false}
                    isFirstVisibleReportAction={false}
                />
            </ComposeProviders>
        </NavigationContainer>,
    );
    await waitForBatchedUpdatesWithAct();
    expect(screen.queryByText('Bill pay report header')).not.toBeOnTheScreen();

    // When a single expense lands on the bill, so it no longer renders as a table view
    await act(() => Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, {...createRandomTransaction(1), reportID: bill.reportID}));
    await waitForBatchedUpdatesWithAct();

    // Then the creation row shows the report header, since no table view renders it anymore
    expect(screen.getByText('Bill pay report header')).toBeOnTheScreen();
});
