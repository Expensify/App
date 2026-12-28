import useAccessibilityAnnouncement from '@hooks/useAccessibilityAnnouncement';
import {useMentionedAccountIDToNameMap} from '@hooks/useAccountIDToNameMap';
import useIsFSMasked from '@hooks/useIsFSMasked';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import type {FSClass} from '@libs/Fullstory/types';
import getPlatform from '@libs/getPlatform';
import Parser from '@libs/Parser';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {StyleProp, TextStyle, ViewProps, ViewStyle} from 'react-native';
import type {ValueOf} from 'type-fest';

import isEmpty from 'lodash/isEmpty';
import React, {useContext} from 'react';
import {View} from 'react-native';

import FormContext from './Form/FormContext';
import FSClassView from './FSClassView';
import Icon from './Icon';
import RenderHTML from './RenderHTML';
import Text from './Text';

type FormHelpMessageSize = ValueOf<typeof CONST.FORM_HELP_MESSAGE_SIZE>;

type FormHelpMessageProps = {
    /** Error or hint text. Ignored when children is not empty */
    message?: string | React.ReactNode;

    /** Children to render next to dot indicator */
    children?: React.ReactNode;

    /** Indicates whether to show error or hint */
    isError?: boolean;

    /** Container style props */
    style?: StyleProp<ViewStyle>;

    /** Message text style props */
    messageStyle?: StyleProp<TextStyle>;

    /** Data attributes applied to the message container. */
    dataSet?: ViewProps['dataSet'];

    /** Whether to show dot indicator */
    shouldShowRedDotIndicator?: boolean;

    /** Whether should render error text as HTML or as Text */
    shouldRenderMessageAsHTML?: boolean;

    /** Whether to show information icon */
    isInfo?: boolean;

    /** Native ID for accessibility association (aria-describedby) */
    nativeID?: string;

    /** Whether this message should be re-announced on repeated form submissions.
     *  All error messages announce on first appearance. This prop controls whether
     *  the message also re-announces when the form is re-submitted with the same errors. */
    shouldReannounceOnSubmit?: boolean;

    /** FullStory class of the message, for one that repeats personal data. Readable by default, since most messages are text we write. */
    forwardedFSClass?: FSClass;

    /** Size of the error dot and its gap to the text. `compact` is the small dot of expense rows, for a screen that lists several errors close together */
    size?: FormHelpMessageSize;
};

function FormHelpMessage({
    message = '',
    children,
    isError = true,
    style,
    messageStyle,
    dataSet,
    shouldShowRedDotIndicator = true,
    shouldRenderMessageAsHTML = false,
    isInfo = false,
    nativeID,
    shouldReannounceOnSubmit = false,
    forwardedFSClass = CONST.FULLSTORY.CLASS.UNMASK,
    size = CONST.FORM_HELP_MESSAGE_SIZE.DEFAULT,
}: FormHelpMessageProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['DotIndicator', 'Exclamation']);
    const {getErrorAnnouncementKey} = useContext(FormContext);
    const errorAnnouncementKey = getErrorAnnouncementKey();
    const isMasked = useIsFSMasked(forwardedFSClass);
    const isCompact = size === CONST.FORM_HELP_MESSAGE_SIZE.COMPACT;
    const dotSize = isCompact ? variables.iconSizeExtraSmall : variables.iconSizeNormal;

    const isWeb = getPlatform() === CONST.PLATFORM.WEB;
    const shouldAnnounceError = isError && typeof message === 'string' && !!message && !shouldRenderMessageAsHTML && children == null;
    const shouldUseSeparateWebLiveAnnouncement = isWeb && !!nativeID && shouldAnnounceError;
    const visibleMessageRole = shouldUseSeparateWebLiveAnnouncement || !shouldAnnounceError ? undefined : CONST.ROLE.ALERT;
    const visibleMessageLiveRegion = shouldUseSeparateWebLiveAnnouncement || !shouldAnnounceError ? undefined : 'assertive';

    const trimmedMessage = typeof message === 'string' ? message.trim() : '';
    const accountIDToName = useMentionedAccountIDToNameMap(shouldRenderMessageAsHTML ? trimmedMessage : undefined);

    let errorAnnouncementText;
    if (!isError || typeof message !== 'string') {
        errorAnnouncementText = '';
    } else if (!trimmedMessage) {
        errorAnnouncementText = '';
    } else {
        errorAnnouncementText = shouldRenderMessageAsHTML ? Parser.htmlToText(trimmedMessage, {accountIDToName}) : trimmedMessage;
    }

    const hasError = errorAnnouncementText.length > 0;

    useAccessibilityAnnouncement(message, shouldAnnounceError);

    // Re-announce on native via AccessibilityInfo when form is re-submitted
    useAccessibilityAnnouncement(errorAnnouncementText, hasError && shouldReannounceOnSubmit && errorAnnouncementKey > 0, {
        shouldAnnounceOnNative: true,
        announcementKey: errorAnnouncementKey,
    });

    let HTMLMessage;
    if (typeof message !== 'string' || !shouldRenderMessageAsHTML) {
        HTMLMessage = '';
    } else {
        // Messages that are already HTML (for example a saved category description hint) must not be parsed again,
        // or ExpensiMark re-wraps their mentions and the mention renders blank.
        const replacedText = Parser.isHTML(message)
            ? message
            : Parser.replace(message, {
                  shouldEscapeText: false,
              });
        if (isError) {
            HTMLMessage = `<alert-text>${replacedText}</alert-text>`;
        } else {
            HTMLMessage = `<muted-text-label>${replacedText}</muted-text-label>`;
        }
    }

    const errorIconLabel = isError && shouldShowRedDotIndicator ? translate('accessibilityHints.error') : undefined;

    if (isEmpty(message) && isEmpty(children)) {
        return null;
    }

    return (
        // Help and error messages are text we write, not user data, so they stay readable in session recordings even under a masked field
        <FSClassView
            style={[styles.flexRow, styles.alignItemsCenter, styles.mt2, styles.mb1, style]}
            dataSet={dataSet}
            forwardedFSClass={forwardedFSClass}
        >
            {isError && shouldShowRedDotIndicator && (
                <View
                    accessible
                    role={CONST.ROLE.IMG}
                    accessibilityLabel={errorIconLabel}
                >
                    <Icon
                        src={icons.DotIndicator}
                        fill={theme.danger}
                        width={dotSize}
                        height={dotSize}
                    />
                </View>
            )}
            {isInfo && (
                <Icon
                    src={icons.Exclamation}
                    fill={theme.icon}
                    size={CONST.ICON_SIZE.SMALL}
                    additionalStyles={[styles.mr1]}
                />
            )}
            <View style={[styles.flex1, isError && shouldShowRedDotIndicator && (isCompact ? styles.ml1 : styles.ml2)]}>
                {children ??
                    (shouldRenderMessageAsHTML ? (
                        <RenderHTML html={HTMLMessage} />
                    ) : (
                        <Text
                            style={[isError ? styles.formError : styles.formHelp, styles.mb0, messageStyle]}
                            nativeID={nativeID}
                            role={visibleMessageRole}
                            accessibilityRole={!isWeb && shouldAnnounceError ? CONST.ROLE.ALERT : undefined}
                            accessibilityLiveRegion={visibleMessageLiveRegion}
                            // Masking does not cover attributes, and Text copies its string into the accessibility label on Android
                            {...(isMasked ? {accessibilityLabel: ''} : {})}
                        >
                            {message}
                        </Text>
                    ))}
                {shouldUseSeparateWebLiveAnnouncement && (
                    <Text
                        style={styles.hiddenElementOutsideOfWindow}
                        role={CONST.ROLE.ALERT}
                        accessibilityLiveRegion="assertive"
                    >
                        {message}
                    </Text>
                )}
                {isWeb && shouldReannounceOnSubmit && hasError && errorAnnouncementKey > 0 && (
                    <Text
                        key={`reannounce-${errorAnnouncementKey}`}
                        style={styles.hiddenElementOutsideOfWindow}
                        role={CONST.ROLE.ALERT}
                        accessibilityLiveRegion="assertive"
                    >
                        {errorAnnouncementText}
                    </Text>
                )}
            </View>
        </FSClassView>
    );
}

export default FormHelpMessage;
export type {FormHelpMessageSize};
