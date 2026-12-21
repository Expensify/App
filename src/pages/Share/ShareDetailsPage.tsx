import AttachmentPreview from '@components/AttachmentPreview';
import HeaderWithBackButton from '@components/HeaderWithBackButton';
import {usePersonalDetails} from '@components/OnyxListItemProvider';
import {PressableWithoutFeedback} from '@components/Pressable';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import BareUserListItem from '@components/SelectionList/ListItem/BareUserListItem';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useAncestors from '@hooks/useAncestors';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useReportAttention from '@hooks/useReportAttention';
import useReportIsArchived from '@hooks/useReportIsArchived';
import {useAllReportNames} from '@hooks/useReportNames';
import useReportOrReportDraft from '@hooks/useReportOrReportDraft';
import {useReportStatuses} from '@hooks/useReportStatus';
import useThemeStyles from '@hooks/useThemeStyles';

import {addAttachmentWithComment, addComment, openReport} from '@libs/actions/Report';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import {getFileName, readFileAsync} from '@libs/fileDownload/FileUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Navigation from '@libs/Navigation/Navigation';
import type {ShareNavigatorParamList} from '@libs/Navigation/types';
import {getReportDisplayOption} from '@libs/OptionsListUtils';
import {shouldValidateFile} from '@libs/ReceiptUtils';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import AttachmentModalContext from '@pages/media/AttachmentModalScreen/AttachmentModalContext';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {Report as ReportType} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import KeyboardUtils from '@src/utils/keyboard';

import type {StackScreenProps} from '@react-navigation/stack';
import type {OnyxEntry} from 'react-native-onyx';

import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import {isDraftReportSelector} from '@selectors/Report';
import {pendingDeleteMemberAccountIDsSelector} from '@selectors/ReportMetaData';
import React, {useContext, useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import ShareButton from './ShareButton';
import {showErrorAlert} from './ShareRootPage';
import useShareFileSizeValidation from './useShareFileSizeValidation';

type ShareDetailsPageProps = StackScreenProps<ShareNavigatorParamList, typeof SCREENS.SHARE.SHARE_DETAILS>;

function ShareDetailsPage({route}: ShareDetailsPageProps) {
    const {reportOrAccountID} = route.params;

    const icons = useMemoizedLazyExpensifyIcons(['FallbackAvatar']);
    const styles = useThemeStyles();
    const {translate, dateFnsLocale, formatPhoneNumber} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const [unknownUserDetails] = useOnyx(ONYXKEYS.SHARE_UNKNOWN_USER_DETAILS);
    const [currentAttachment] = useOnyx(ONYXKEYS.SHARE_TEMP_FILE);
    const [validatedFile] = useOnyx(ONYXKEYS.VALIDATED_FILE_OBJECT);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const [isDraftReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${reportOrAccountID}`, {selector: isDraftReportSelector});
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const delegateAccountID = useDelegateAccountID();

    const reportNames = useAllReportNames();
    const reportAttention = useReportAttention();
    const reportStatuses = useReportStatuses();
    const personalDetails = usePersonalDetails();
    const personalDetail = useCurrentUserPersonalDetails();
    const isTextShared = currentAttachment?.mimeType === CONST.SHARE_FILE_MIMETYPE.TXT;
    const shouldUsePreValidatedFile = shouldValidateFile(currentAttachment);
    const [message, setMessage] = useState(isTextShared ? (currentAttachment?.content ?? '') : '');
    const [errorTitle, setErrorTitle] = useState<string | undefined>(undefined);
    const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);
    // State drives the loading UI; the ref blocks repeated share calls before React re-renders.
    const [isSharing, setIsSharing] = useState(false);
    const isSharingRef = useRef(false);

    const report: OnyxEntry<ReportType> = useReportOrReportDraft(reportOrAccountID);
    const [pendingDeleteMemberAccountIDs] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${getNonEmptyStringOnyxID(report?.reportID)}`, {selector: pendingDeleteMemberAccountIDsSelector});
    const privateIsArchived = useReportIsArchived(report?.reportID);
    const ancestors = useAncestors(report);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`);
    const currentUserAccountID = personalDetail?.accountID ?? CONST.DEFAULT_NUMBER_ID;
    const displayReport = getReportDisplayOption({
        dateFnsLocale,
        convertToDisplayString,
        report,
        unknownUserDetails,
        personalDetails,
        privateIsArchived,
        policy,
        conciergeReportID,
        translate,
        currentUserAccountID,
        reportNames,
        reportAttention,
        reportStatuses,
        rules,
        formatPhoneNumber,
        pendingDeleteMemberAccountIDs,
    });

    const shouldShowAttachment = !isTextShared;
    const fileSource = shouldUsePreValidatedFile ? (validatedFile?.uri ?? '') : (currentAttachment?.content ?? '');

    // Shared text has no file, so there is no file name to read from its content
    let validateFileName;
    if (!shouldShowAttachment) {
        validateFileName = '';
    } else {
        validateFileName = shouldUsePreValidatedFile ? getFileName(validatedFile?.uri ?? CONST.ATTACHMENT_IMAGE_DEFAULT_NAME) : getFileName(currentAttachment?.content ?? '');
    }

    const fileType = shouldUsePreValidatedFile ? (validatedFile?.type ?? CONST.SHARE_FILE_MIMETYPE.JPEG) : (currentAttachment?.mimeType ?? '');

    const reportAttachmentsContext = useContext(AttachmentModalContext);
    const showAttachmentModalScreen = () => {
        reportAttachmentsContext.setCurrentAttachment<typeof SCREENS.SHARE.SHARE_DETAILS_ATTACHMENT>({
            source: fileSource,
            headerTitle: validateFileName,
            originalFileName: validateFileName,
            fallbackSource: icons.FallbackAvatar,
        });
        Navigation.navigate(ROUTES.SHARE_DETAILS_ATTACHMENT);
    };

    useShareFileSizeValidation(currentAttachment?.content, setErrorTitle, setErrorMessage, !errorTitle && shouldShowAttachment);

    useEffect(() => {
        if (!errorTitle || !errorMessage) {
            return;
        }

        showErrorAlert(errorTitle, errorMessage);
    }, [errorTitle, errorMessage]);

    if (isEmptyObject(report)) {
        return <NotFoundPage />;
    }

    const handleShare = () => {
        if (isSharingRef.current || !currentAttachment || (shouldUsePreValidatedFile && !validatedFile)) {
            return;
        }

        // Block repeat taps immediately and keep the lock until the share page is dismissed.
        isSharingRef.current = true;
        setIsSharing(true);

        if (isTextShared) {
            addComment({
                report,
                notifyReportID: report.reportID,
                ancestors,
                text: message,
                timezoneParam: personalDetail.timezone ?? CONST.DEFAULT_TIME_ZONE,
                currentUserAccountID: personalDetail.accountID,
                delegateAccountID,
                conciergeReportID,
            });
            const routeToNavigate = ROUTES.REPORT_WITH_ID.getRoute(reportOrAccountID);
            Navigation.revealRouteBeforeDismissingModal(routeToNavigate);
            return;
        }

        readFileAsync(
            fileSource,
            validateFileName,
            (file) => {
                if (isDraftReport) {
                    openReport({
                        reportID: report.reportID,
                        introSelected,
                        participants:
                            displayReport.participantsList
                                ?.filter((u) => u.accountID !== personalDetail.accountID)
                                .map((u) => ({
                                    login: u.login ?? '',
                                    accountIDForOptimisticData: u.accountID,
                                })) ?? [],
                        personalDetails,
                        newReportObject: report,
                        conciergeChat,
                        hasReportActions: false,
                        currentUserAccountID: personalDetail.accountID,
                        isSelfTourViewed: guidedSetupAndTourStatus?.isSelfTourViewed,
                        hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
                    });
                }
                if (report.reportID) {
                    addAttachmentWithComment({
                        report,
                        notifyReportID: report.reportID,
                        ancestors,
                        attachments: file,
                        currentUserAccountID: personalDetail.accountID,
                        text: message,
                        timezone: personalDetail.timezone,
                        delegateAccountID,
                        conciergeReportID,
                    });
                }

                const routeToNavigate = ROUTES.REPORT_WITH_ID.getRoute(reportOrAccountID);
                Navigation.revealRouteBeforeDismissingModal(routeToNavigate);
            },
            () => {
                isSharingRef.current = false;
                setIsSharing(false);
            },
            fileType,
        );
    };

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom
            keyboardAvoidingViewBehavior="padding"
            shouldEnableMinHeight={canUseTouchScreen()}
            testID="ShareDetailsPage"
        >
            <PressableWithoutFeedback
                onPress={() => {
                    KeyboardUtils.dismiss();
                }}
                accessible={false}
                sentryLabel={CONST.SENTRY_LABEL.SHARE_DETAIL.DISMISS_KEYBOARD_BUTTON}
            >
                <HeaderWithBackButton
                    title={translate('share.shareToExpensify')}
                    shouldShowBackButton
                />
            </PressableWithoutFeedback>

            <ScrollView
                style={[styles.flex1, styles.appBG]}
                contentContainerStyle={styles.flexGrow1}
                keyboardShouldPersistTaps="handled"
            >
                <PressableWithoutFeedback
                    onPress={() => {
                        KeyboardUtils.dismiss();
                    }}
                    accessible={false}
                    sentryLabel={CONST.SENTRY_LABEL.SHARE_DETAIL.DISMISS_KEYBOARD_BUTTON}
                >
                    {!!report && (
                        <View>
                            <View style={[styles.optionsListSectionHeader, styles.justifyContentCenter]}>
                                <Text style={[styles.ph5, styles.textLabelSupporting]}>{translate('common.to')}</Text>
                            </View>
                            <BareUserListItem
                                item={displayReport}
                                isFocused={false}
                                showTooltip={false}
                                onSelectRow={() => {
                                    KeyboardUtils.dismiss();
                                }}
                                pressableStyle={[styles.flexRow]}
                                shouldSyncFocus={false}
                            />
                        </View>
                    )}
                </PressableWithoutFeedback>
                <View style={[styles.ph5, styles.flex1, styles.flexColumn, styles.overflowHidden]}>
                    <View style={styles.pv3}>
                        <ScrollView scrollEnabled={false}>
                            <TextInput
                                autoFocus={false}
                                value={message}
                                scrollEnabled
                                type="markdown"
                                autoGrowHeight
                                maxAutoGrowHeight={variables.textInputAutoGrowMaxHeight}
                                onChangeText={setMessage}
                                accessibilityLabel={translate('share.messageInputLabel')}
                                label={translate('share.messageInputLabel')}
                            />
                        </ScrollView>
                    </View>
                    <PressableWithoutFeedback
                        onPress={() => {
                            KeyboardUtils.dismiss();
                        }}
                        accessible={false}
                        sentryLabel={CONST.SENTRY_LABEL.SHARE_DETAIL.DISMISS_KEYBOARD_BUTTON}
                    >
                        {shouldShowAttachment && (
                            <>
                                <View style={[styles.pt6, styles.pb2]}>
                                    <Text style={styles.textLabelSupporting}>{translate('common.attachment')}</Text>
                                </View>
                                <AttachmentPreview
                                    source={fileSource ?? ''}
                                    aspectRatio={currentAttachment?.aspectRatio}
                                    onPress={showAttachmentModalScreen}
                                    onLoadError={() => {
                                        showErrorAlert(translate('attachmentPicker.attachmentError'), translate('attachmentPicker.errorWhileSelectingCorruptedAttachment'));
                                    }}
                                />
                            </>
                        )}
                    </PressableWithoutFeedback>
                </View>
            </ScrollView>
            <ShareButton
                onPress={handleShare}
                isLoading={isSharing}
            />
        </ScreenWrapper>
    );
}

export default ShareDetailsPage;
