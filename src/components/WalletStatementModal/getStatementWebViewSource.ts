import type {WebViewSourceUri} from 'react-native-webview/lib/WebViewTypes';

function getStatementWebViewSource(statementPageURL: string, authToken: string): WebViewSourceUri {
    return {
        uri: statementPageURL,
        headers: {Cookie: `authToken=${authToken}`},
    };
}

export default getStatementWebViewSource;
