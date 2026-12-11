import {render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ReceiptPageNavigator from '@components/ReportActionItem/ReceiptPageNavigator';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

describe('ReceiptPageNavigator', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return IntlStore.load(CONST.LOCALES.EN);
    });

    it('sizes the pill from the widest page number, not the last page', async () => {
        // Given a 7-page receipt on page 6, where the font draws 6 wider than 7
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <ReceiptPageNavigator
                    page={6}
                    pageCount={7}
                    isLoading={false}
                    onChangePage={jest.fn()}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the pill is drawn
        // Then the hidden copy that sizes it uses the widest digit, so "Page 6 of 7" fits on one line without losing the "7"
        expect(screen.getByText('Page 8 of 7', {includeHiddenElements: true})).toBeTruthy();
        expect(screen.getByText('Page 6 of 7')).toBeTruthy();
    });
});
