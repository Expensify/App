import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import FormHelpMessage from '@components/FormHelpMessage';
import HeaderWithBackButton from '@components/HeaderWithBackButton';
import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';
import type {ListItem} from '@components/SelectionList/ListItem/types';
import UserListItem from '@components/SelectionList/ListItem/UserListItem';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePersonalDetailByLogin from '@hooks/usePersonalDetailByLogin';
import {useAllPersonalDetails, usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import useThemeStyles from '@hooks/useThemeStyles';

import {getRejectToStartAccountID, isBillReport} from '@libs/BillUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import isReportTopmostSplitNavigator from '@libs/Navigation/helpers/isReportTopmostSplitNavigator';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import type {MoneyRequestNavigatorParamList} from '@libs/Navigation/types';
import {temporaryGetDisplayNameOrDefault} from '@libs/PersonalDetailsUtils';
import {isInstantSubmitEnabled} from '@libs/PolicyUtils';
import {isClosedReport} from '@libs/ReportUtils';

import {rejectExpenseReport} from '@userActions/IOU/RejectMoneyRequest';
import {navigateToConciergeChat} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import {currentCycleForwardedActorAccountIDsSelector, submitterAndLastForwardedActorEmailSelector} from '@src/selectors/RejectExpenseReport';
import INPUT_IDS from '@src/types/form/ReportRejectForm';
import {getEmptyObject} from '@src/types/utils/EmptyObject';

import {guidedSetupAndTourStatusSelector, isTrackIntentUserSelector} from '@selectors/Onboarding';
import React, {useRef, useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

type RejectExpenseReportPageProps = PlatformStackScreenProps<MoneyRequestNavigatorParamList, typeof SCREENS.MONEY_REQUEST.REPORT_REJECT>;

function RejectExpenseReportPage({route}: RejectExpenseReportPageProps) {
    const {reportID} = route.params;
    const {translate, formatPhoneNumber} = useLocalize();
    const styles = useThemeStyles();
    const {inputCallbackRef} = useAutoFocusInput();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();

    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(report?.policyID)}`);
    const isBill = isBillReport(report);
    const [forwardedActorAccountIDs] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(reportID)}`, {
        selector: currentCycleForwardedActorAccountIDsSelector,
    });
    const isBillClosedAfterApproval = isBill && report?.stateNum === CONST.REPORT.STATE_NUM.APPROVED && isClosedReport(report);
    const rejectToStartAccountID = getRejectToStartAccountID(report);
    const [{submitterEmail, lastForwardedActorEmail} = getEmptyObject<{submitterEmail: string | undefined; lastForwardedActorEmail: string | undefined}>()] = useAllPersonalDetails(
        submitterAndLastForwardedActorEmailSelector(rejectToStartAccountID, forwardedActorAccountIDs, currentUserPersonalDetails?.accountID, policy),
    );
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const [selectedTargetAccountID, setSelectedTargetAccountID] = useState<string>('');
    const [selectionError, setSelectionError] = useState<string>('');
    const isSubmitAttempt = useRef(false);
    const [conciergePersonalDetails] = usePersonalDetailsByIDs([CONST.ACCOUNT_ID.CONCIERGE]);

    const lastForwardedActorDetails = usePersonalDetailByLogin(lastForwardedActorEmail);

    const previousApprover = !lastForwardedActorDetails?.accountID
        ? null
        : {
              accountID: lastForwardedActorDetails.accountID,
              displayName: temporaryGetDisplayNameOrDefault({passedPersonalDetails: lastForwardedActorDetails, translate, formatPhoneNumber}),
              email: lastForwardedActorEmail,
          };

    // A canceled payment can leave a bill submitted with a closed status, and Auth still allows rejecting it to a previous approver.
    const hasPreviousApprover = !isBillClosedAfterApproval && previousApprover !== null;

    // Like Classic, a bill on an instant submit policy goes back to its last approver instead of the invoice sender when it has one.
    const canRejectToStart = !!rejectToStartAccountID && !(isBill && hasPreviousApprover && isInstantSubmitEnabled(policy));

    const submitterName = usePersonalDetailByLogin(submitterEmail, (personalDetails) =>
        temporaryGetDisplayNameOrDefault({passedPersonalDetails: personalDetails, translate, formatPhoneNumber}),
    );

    const options: Array<ListItem & {accountID: number}> = [];

    if (hasPreviousApprover) {
        options.push({
            text: `${previousApprover.displayName} (${translate('iou.rejectReport.lastApprover')})`,
            alternateText: previousApprover.email,
            keyForList: String(previousApprover.accountID),
            accountID: previousApprover.accountID,
            isSelected: selectedTargetAccountID === String(previousApprover.accountID),
        });
    }

    if (canRejectToStart) {
        options.push({
            text: `${submitterName} (${translate('iou.rejectReport.submitter')})`,
            alternateText: submitterEmail,
            keyForList: String(rejectToStartAccountID),
            accountID: rejectToStartAccountID,
            isSelected: selectedTargetAccountID === String(rejectToStartAccountID),
        });
    }

    const shouldShowTargetPicker = options.length > 1;
    const validSelectedTargetAccountID = options.some((option) => option.keyForList === selectedTargetAccountID) ? selectedTargetAccountID : '';

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.REPORT_REJECT_FORM>) => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.REPORT_REJECT_FORM> = {};
        if (!values[INPUT_IDS.COMMENT]) {
            errors[INPUT_IDS.COMMENT] = translate('common.error.fieldRequired');
        }
        if (isSubmitAttempt.current && shouldShowTargetPicker && !validSelectedTargetAccountID) {
            setSelectionError(translate('iou.rejectReport.selectMemberError'));
            errors[INPUT_IDS.COMMENT] = errors[INPUT_IDS.COMMENT] ?? undefined;
        } else if (isSubmitAttempt.current) {
            setSelectionError('');
        }
        isSubmitAttempt.current = false;
        return errors;
    };

    const handleBeforeSubmit = () => {
        isSubmitAttempt.current = true;
    };

    const rejectReport = async (values: FormOnyxValues<typeof ONYXKEYS.FORMS.REPORT_REJECT_FORM>) => {
        if (isDelegateAccessRestricted) {
            showDelegateNoAccessModal();
            return;
        }

        const targetAccountID = shouldShowTargetPicker ? Number(validSelectedTargetAccountID) : options.at(0)?.accountID;
        if (!report || !targetAccountID) {
            return;
        }
        const [introSelected, onboarding, conciergeReportID, rules] = await Onyx.multiGet([
            ONYXKEYS.NVP_INTRO_SELECTED,
            ONYXKEYS.NVP_ONBOARDING,
            ONYXKEYS.CONCIERGE_REPORT_ID,
            ONYXKEYS.COLLECTION.RULE,
        ]);
        const isTrackIntentUser = isTrackIntentUserSelector(introSelected);
        const guidedSetupAndTourStatus = guidedSetupAndTourStatusSelector(onboarding);
        const reject = () =>
            rejectExpenseReport(
                report,
                targetAccountID,
                values[INPUT_IDS.COMMENT],
                currentUserPersonalDetails?.accountID,
                currentUserPersonalDetails?.displayName,
                currentUserPersonalDetails?.avatar,
                isTrackIntentUser,
                delegateAccountID,
                rules,
            );

        // Rejecting a bill back to the start deletes it, so leave the bill before it is removed. The report handler
        // can't navigate here because the report screen mounts again when the bill disappears.
        if (isBill && targetAccountID === rejectToStartAccountID) {
            Navigation.dismissModal({
                afterTransition: () => {
                    // Dismissing the modal already closes the report opened from Search.
                    if (!isReportTopmostSplitNavigator() || Navigation.getTopmostReportId() !== report.reportID) {
                        reject();
                        return;
                    }

                    Navigation.popToSidebar();
                    navigateToConciergeChat({
                        conciergeReportID,
                        introSelected,
                        currentUserAccountID: currentUserPersonalDetails.accountID,
                        delegateAccountID,
                        isSelfTourViewed: guidedSetupAndTourStatus.isSelfTourViewed,
                        hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus.hasCompletedGuidedSetupFlow,
                        conciergePersonalDetails,
                    });

                    // The reject doesn't wait for Concierge to open, because it must be sent even when that navigation stalls.
                    TransitionTracker.runAfterTransitions({callback: reject, waitForUpcomingTransition: true});
                },
            });
            return;
        }

        reject();
        Navigation.goBack();
    };

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom
            shouldEnableMaxHeight
            testID="RejectExpenseReportPage"
        >
            <HeaderWithBackButton
                title={translate('iou.rejectReport.title', {count: 1})}
                onBackButtonPress={Navigation.goBack}
            />
            <FormProvider
                shouldConstrainWebContentHeight
                formID={ONYXKEYS.FORMS.REPORT_REJECT_FORM}
                submitButtonText={translate('iou.rejectReport.title', {count: 1})}
                style={[styles.flexGrow1, styles.ph5]}
                onSubmit={rejectReport}
                validate={validate}
                onBeforeSubmit={handleBeforeSubmit}
                enabledWhenOffline
                shouldHideFixErrorsAlert
                buttonVariant={CONST.BUTTON_VARIANT.DANGER}
                submitFlexEnabled={false}
                shouldRenderFooterAboveSubmit
                footerContent={selectionError ? <FormHelpMessage message={selectionError} /> : undefined}
            >
                <View style={styles.mb5}>
                    <Text>{translate('iou.rejectReport.description', {count: 1})}</Text>
                </View>
                <AutoGrowHeightInputContainer shouldKeepMinimumHeight>
                    {(maxAutoGrowHeight) => (
                        <>
                            <View style={styles.mb6}>
                                <InputWrapper
                                    InputComponent={TextInput}
                                    inputID={INPUT_IDS.COMMENT}
                                    valueType="string"
                                    name="comment"
                                    defaultValue={undefined}
                                    label={translate('iou.rejectReport.rejectReason')}
                                    accessibilityLabel={translate('iou.rejectReport.rejectReason')}
                                    ref={inputCallbackRef}
                                    autoGrowHeight
                                    shouldSubmitForm
                                    maxAutoGrowHeight={maxAutoGrowHeight}
                                />
                            </View>
                            {/* The approver choice stays right under the input, inside the measured content, so the input only grows into the space left below it. */}
                            {shouldShowTargetPicker && (
                                <View style={styles.mb6}>
                                    <Text style={[styles.mb3]}>{translate('iou.rejectReport.selectTarget')}</Text>
                                    <View style={styles.mhn5}>
                                        <SelectionList
                                            data={options}
                                            ListItem={UserListItem}
                                            onSelectRow={(item) => {
                                                setSelectedTargetAccountID(item.keyForList ?? '');
                                                setSelectionError('');
                                            }}
                                            initiallyFocusedItemKey={selectedTargetAccountID}
                                        />
                                    </View>
                                </View>
                            )}
                        </>
                    )}
                </AutoGrowHeightInputContainer>
            </FormProvider>
        </ScreenWrapper>
    );
}

RejectExpenseReportPage.displayName = 'RejectExpenseReportPage';

export default RejectExpenseReportPage;
