import LoadingIndicator from '@components/LoadingIndicator';

import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import getAPIAuthorizationHeader from '@libs/Network/getAPIAuthorizationHeader';

import ONYXKEYS from '@src/ONYXKEYS';
import type {FileObject} from '@src/types/utils/Attachment';

import {authTokenSelector} from '@selectors/Session';
import React, {useState} from 'react';
import {View} from 'react-native';
import Pdf from 'react-native-pdf';

import type PDFThumbnailProps from './types';

import PDFThumbnailError from './PDFThumbnailError';

function PDFThumbnail({previewSourceURL, style, enabled = true, fitPolicy = 0, onPassword, onLoadError, onLoadSuccess}: PDFThumbnailProps) {
    const styles = useThemeStyles();
    const sizeStyles = [styles.w100, styles.h100];
    const [failedToLoad, setFailedToLoad] = useState(false);
    const [authToken] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenSelector});

    return (
        <View style={[style, styles.overflowHidden]}>
            <View style={[sizeStyles, !failedToLoad && styles.alignItemsCenter, styles.justifyContentCenter]}>
                {enabled && !failedToLoad && (
                    <Pdf
                        fitPolicy={fitPolicy}
                        trustAllCerts={false}
                        renderActivityIndicator={() => <LoadingIndicator />}
                        singlePage
                        source={{uri: previewSourceURL, headers: getAPIAuthorizationHeader(previewSourceURL, authToken)}}
                        style={sizeStyles}
                        onError={(error) => {
                            if ('message' in error && typeof error.message === 'string' && error.message.match(/password/i) && onPassword) {
                                onPassword();
                                return;
                            }
                            if (onLoadError) {
                                onLoadError();
                            }
                            setFailedToLoad(true);
                        }}
                        onLoadComplete={(numberOfPages) => {
                            if (!onLoadSuccess) {
                                return;
                            }
                            onLoadSuccess(numberOfPages);
                        }}
                    />
                )}
                {failedToLoad && <PDFThumbnailError />}
            </View>
        </View>
    );
}

PDFThumbnail.displayName = 'PDFThumbnail';

// Match the web batch validator so useFilesValidation can use the same component on both platforms.
// Native has no PDF.js worker to share. Remounting clears the previous receipt's error state.
function PDFBatchValidation(props: PDFThumbnailProps) {
    return (
        <PDFThumbnail
            key={props.previewSourceURL}
            {...props}
        />
    );
}

// Native validates PDFs with react-native-pdf.
const validatePDFBatch: ((files: FileObject[], signal: AbortSignal) => Promise<boolean>) | undefined = undefined;

export {PDFBatchValidation, validatePDFBatch};
export default PDFThumbnail;
