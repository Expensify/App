import {render} from '@testing-library/react-native';

import type * as AndroidStatementWebViewSource from '@components/WalletStatementModal/getStatementWebViewSource.android';
import type * as NativeWalletStatementModal from '@components/WalletStatementModal/index.native';

import type {Session} from '@src/types/onyx';

import type {WebViewProps} from 'react-native-webview';

import React from 'react';
import {WebView} from 'react-native-webview';

const {default: WalletStatementModal} = jest.requireActual<typeof NativeWalletStatementModal>('../../src/components/WalletStatementModal/index.native');

let mockSession: Session | undefined;

jest.mock('@components/WalletStatementModal/getStatementWebViewSource', () =>
    jest.requireActual<typeof AndroidStatementWebViewSource>('@components/WalletStatementModal/getStatementWebViewSource.android'),
);
jest.mock('@components/WalletStatementModal/walletNavigationUtils', () => jest.fn());
jest.mock('@components/ActivityIndicator', () => () => null);
jest.mock('@hooks/useDelegateAccountID', () => () => undefined);
jest.mock('@hooks/useOnyx', () => (key: string) => [key === 'session' ? mockSession : undefined, {status: 'loaded'}]);
jest.mock('@hooks/usePersonalDetails', () => ({usePersonalDetailsByIDs: () => [undefined, {status: 'loaded'}]}));
jest.mock('@hooks/useThemeStyles', () => () => ({flex1: {}, fullScreenLoading: {}}));
jest.mock('react-native-webview', () => ({
    WebView: jest.fn<null, [WebViewProps]>(() => null),
}));

const STATEMENT_URL = 'https://www.expensify.com/statement.php?period=202610';

describe('WalletStatementModal on Android', () => {
    beforeEach(() => {
        mockSession = undefined;
        jest.clearAllMocks();
    });

    it('loads the statement with the token in the POST body after the session is available', () => {
        // Given the user opens the statement before the app has the session token
        const {rerender} = render(<WalletStatementModal statementPageURL={STATEMENT_URL} />);
        expect(WebView).not.toHaveBeenCalled();

        // When the app receives the session token
        mockSession = {authToken: 'a+b&c', accountID: 123};
        rerender(<WalletStatementModal statementPageURL={STATEMENT_URL} />);

        // Then the first request uses the POST body because Android can discard a custom Cookie header.
        expect(jest.mocked(WebView).mock.lastCall?.[0].source).toEqual({
            uri: STATEMENT_URL,
            method: 'POST',
            body: 'authToken=a%2Bb%26c',
        });
    });
});
