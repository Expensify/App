import type {WebViewSourceUri} from 'react-native-webview/lib/WebViewTypes';

// Android WebView can replace a custom Cookie header with cookies from its own store.
function getStatementWebViewSource(statementPageURL: string, authToken: string): WebViewSourceUri {
    return {
        uri: statementPageURL,
        method: 'POST',
        body: `authToken=${encodeURIComponent(authToken)}`,
    };
}

export default getStatementWebViewSource;
