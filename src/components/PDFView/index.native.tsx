import KeyboardAvoidingView from '@components/KeyboardAvoidingView';
import LoadingIndicator from '@components/LoadingIndicator';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';

import useKeyboardState from '@hooks/useKeyboardState';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import getAPIAuthorizationHeader from '@libs/Network/getAPIAuthorizationHeader';
import {openTravelDotLink} from '@libs/openTravelDotLink';
import shouldEnableAttachmentModalKeyboardAvoidance from '@libs/shouldEnableAttachmentModalKeyboardAvoidance';
import {getRelativeUrl, isTravelLink} from '@libs/TravelUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {StyleProp, ViewStyle} from 'react-native';
import type {PdfProps} from 'react-native-pdf';

import {authTokenSelector} from '@selectors/Session';
import React, {useEffect, useState} from 'react';
import {Keyboard, Linking, View} from 'react-native';
import ReactNativeBlobUtil from 'react-native-blob-util';
import PDF from 'react-native-pdf';

import type {PDFViewNativeProps} from './types';

import getPDFCacheFileName from './getPDFCacheFileName';
import isAllowedPDFLink from './isAllowedPDFLink';
import PDFPasswordForm from './PDFPasswordForm';

/**
 * On the native layer, we use react-native-pdf/PDF to display PDFs. If a PDF is
 * password-protected we render a PDFPasswordForm to request a password
 * from the user.
 *
 * In order to render things nicely during a password challenge we need
 * to keep track of additional state. In particular, the
 * react-native-pdf/PDF component is both conditionally rendered and hidden
 * depending upon the situation. It needs to be rerendered on each password
 * submission because it doesn't dynamically handle updates to its
 * password property. And we need to hide it during password challenges
 * so that PDFPasswordForm doesn't bounce when react-native-pdf/PDF
 * is (temporarily) rendered.
 */

const LOADING_THUMBNAIL_HEIGHT = 250;
const LOADING_THUMBNAIL_WIDTH = 250;

function PDFView({
    onToggleKeyboard,
    onLoadComplete,
    fileName,
    onPress,
    isFocused,
    onScaleChanged,
    sourceURL,
    onLoadError,
    isUsedAsChatAttachment,
    isUsedInAttachmentModal,
}: PDFViewNativeProps) {
    const [shouldRequestPassword, setShouldRequestPassword] = useState(false);
    const [shouldAttemptPDFLoad, setShouldAttemptPDFLoad] = useState(true);
    const [shouldShowLoadingIndicator, setShouldShowLoadingIndicator] = useState(true);
    const [isPasswordInvalid, setIsPasswordInvalid] = useState(false);
    const [failedToLoadPDF, setFailedToLoadPDF] = useState(false);
    const [successToLoadPDF, setSuccessToLoadPDF] = useState(false);
    const [password, setPassword] = useState('');
    const {windowWidth, windowHeight} = useWindowDimensions();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {translate} = useLocalize();
    const themeStyles = useThemeStyles();
    const {isKeyboardShown} = useKeyboardState();
    const StyleUtils = useStyleUtils();
    const {insets} = useSafeAreaPaddings();
    const shouldAvoidKeyboardForPasswordForm = !!isUsedInAttachmentModal && !shouldEnableAttachmentModalKeyboardAvoidance();

    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const [authToken] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenSelector});

    useEffect(() => {
        onToggleKeyboard?.(isKeyboardShown);
    });

    const cacheFileName = getPDFCacheFileName(sourceURL);

    /**
     * Initiate password challenge if message received from react-native-pdf/PDF
     * indicates that a password is required or invalid.
     *
     * For a password challenge the message is "Password required or incorrect password."
     * Note that the message doesn't specify whether the password is simply empty or
     * invalid.
     */

    const initiatePasswordChallenge = () => {
        setShouldShowLoadingIndicator(false);

        // Render password form, and don't render PDF and loading indicator.
        setShouldRequestPassword(true);
        setShouldAttemptPDFLoad(false);

        // The message provided by react-native-pdf doesn't indicate whether this
        // is an initial password request or if the password is invalid. So we just assume
        // that if a password was already entered then it's an invalid password error.
        if (password) {
            setIsPasswordInvalid(true);
        }
    };

    const handleFailureToLoadPDF: NonNullable<PdfProps['onError']> = (error) => {
        const message: unknown = Reflect.get(error, 'message');
        if (typeof message === 'string' && message.match(/password/i)) {
            initiatePasswordChallenge();
            return;
        }
        // react-native-pdf stores whatever the server answers, an error page too. The name stays the same in the next session,
        // so without this the PDF could not be opened again until the stored copy expires.
        ReactNativeBlobUtil.fs.unlink(`${ReactNativeBlobUtil.fs.dirs.CacheDir}/${cacheFileName}`).catch(() => {});
        setFailedToLoadPDF(true);
        setShouldShowLoadingIndicator(false);
        setShouldRequestPassword(false);
        setShouldAttemptPDFLoad(false);
        onLoadError?.();
    };

    /**
     * When the password is submitted via PDFPasswordForm, save the password
     * in state and attempt to load the PDF. Also show the loading indicator
     * since react-native-pdf/PDF will need to reload the PDF.
     *
     * @param pdfPassword Password submitted via PDFPasswordForm
     */
    const attemptPDFLoadWithPassword = (pdfPassword: string) => {
        // Render react-native-pdf/PDF so that it can validate the password.
        // Note that at this point in the password challenge, shouldRequestPassword is true.
        // Thus react-native-pdf/PDF will be rendered - but not visible.
        setPassword(pdfPassword);
        setShouldAttemptPDFLoad(true);
        setShouldShowLoadingIndicator(true);
    };

    /**
     * After the PDF is successfully loaded hide PDFPasswordForm and the loading
     * indicator.
     * @param numberOfPages
     * @param path - Path to cache location
     */
    const finishPDFLoad = (numberOfPages: number, path: string) => {
        Keyboard.dismiss();
        setShouldRequestPassword(false);
        setShouldShowLoadingIndicator(false);
        setSuccessToLoadPDF(true);
        onLoadComplete(path);
    };

    /**
     * Handle press link event on native apps.
     */
    const handlePressLink = (url: string) => {
        if (!isAllowedPDFLink(url)) {
            return;
        }

        if (isTravelLink(url) && activePolicyID) {
            const postLoginPath = getRelativeUrl(url);
            openTravelDotLink(activePolicyID, postLoginPath);
            return;
        }
        Linking.openURL(url);
    };

    function renderPDFView() {
        // Insets are used to adjust the maxWidth of the PDF view in landscape mode
        const pdfWidth = isUsedAsChatAttachment ? LOADING_THUMBNAIL_WIDTH : windowWidth - insets.left - insets.right;
        const pdfHeight = isUsedAsChatAttachment ? LOADING_THUMBNAIL_HEIGHT : windowHeight;

        const pdfStyles: Array<StyleProp<ViewStyle>> = [
            themeStyles.imageModalPDF,
            isUsedAsChatAttachment ? StyleUtils.getWidthAndHeightStyle(pdfWidth, pdfHeight) : StyleUtils.getPDFViewStyle(pdfWidth, pdfHeight),
        ];

        // If we haven't yet successfully validated the password and loaded the PDF,
        // then we need to hide the react-native-pdf/PDF component so that PDFPasswordForm
        // is positioned nicely. We're specifically hiding it because we still need to render
        // the PDF component so that it can validate the password.
        if (shouldRequestPassword) {
            pdfStyles.push(themeStyles.invisible);
        }
        const containerStyles =
            isUsedAsChatAttachment || (shouldRequestPassword && shouldUseNarrowLayout) ? [themeStyles.w100, themeStyles.flex1] : [themeStyles.alignItemsCenter, themeStyles.flex1];
        const loadingIndicatorStyles = isUsedAsChatAttachment
            ? [themeStyles.chatItemPDFAttachmentLoading, StyleUtils.getWidthAndHeightStyle(LOADING_THUMBNAIL_WIDTH, LOADING_THUMBNAIL_HEIGHT)]
            : [];

        return (
            <View style={containerStyles}>
                {shouldAttemptPDFLoad && (
                    <PDF
                        fitPolicy={0}
                        enableDoubleTapZoom
                        trustAllCerts={false}
                        renderActivityIndicator={() => <LoadingIndicator style={loadingIndicatorStyles} />}
                        source={{uri: sourceURL, cache: true, cacheFileName, expiration: 864000, headers: getAPIAuthorizationHeader(sourceURL, authToken)}}
                        style={pdfStyles}
                        onError={handleFailureToLoadPDF}
                        password={password}
                        onLoadComplete={finishPDFLoad}
                        onPageSingleTap={onPress}
                        onScaleChanged={onScaleChanged}
                        onPressLink={handlePressLink}
                    />
                )}
                {shouldRequestPassword && (
                    <KeyboardAvoidingView
                        style={themeStyles.flex1}
                        behavior={shouldAvoidKeyboardForPasswordForm ? 'padding' : undefined}
                        automaticOffset={shouldAvoidKeyboardForPasswordForm}
                    >
                        <PDFPasswordForm
                            isFocused={!!isFocused}
                            onSubmit={attemptPDFLoadWithPassword}
                            onPasswordUpdated={() => setIsPasswordInvalid(false)}
                            isPasswordInvalid={isPasswordInvalid}
                            shouldShowLoadingIndicator={shouldShowLoadingIndicator}
                        />
                    </KeyboardAvoidingView>
                )}
            </View>
        );
    }

    return onPress ? (
        <PressableWithoutFeedback
            onPress={onPress}
            fullDisabled={successToLoadPDF}
            style={[themeStyles.flex1, themeStyles.alignSelfStretch, !failedToLoadPDF && themeStyles.flexRow]}
            accessibilityRole={CONST.ROLE.BUTTON}
            accessibilityLabel={fileName || translate('attachmentView.unknownFilename')}
            sentryLabel={CONST.SENTRY_LABEL.PDF_VIEW.DOCUMENT}
        >
            {renderPDFView()}
        </PressableWithoutFeedback>
    ) : (
        renderPDFView()
    );
}

export default PDFView;
