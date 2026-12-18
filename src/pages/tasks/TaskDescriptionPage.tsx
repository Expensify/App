import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import type {AnimatedTextInputRef} from '@components/RNTextInput';
import ScreenWrapper from '@components/ScreenWrapper';
import TextInput from '@components/TextInput';
import withCurrentUserPersonalDetails from '@components/withCurrentUserPersonalDetails';
import type {WithCurrentUserPersonalDetailsProps} from '@components/withCurrentUserPersonalDetails';

import {useMentionedAccountIDToNameMap} from '@hooks/useAccountIDToNameMap';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useThemeStyles from '@hooks/useThemeStyles';

import {addErrorMessage} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import Parser from '@libs/Parser';
import {getCommentLength, isOpenTaskReport, isTaskReport} from '@libs/ReportUtils';
import updateMultilineInputRange from '@libs/updateMultilineInputRange';

import withReportOrNotFound from '@pages/inbox/report/withReportOrNotFound';
import type {WithReportOrNotFoundProps} from '@pages/inbox/report/withReportOrNotFound';

import {canModifyTask, editTask} from '@userActions/Task';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import INPUT_IDS from '@src/types/form/EditTaskForm';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import {useFocusEffect} from '@react-navigation/native';
import {delegateEmailSelector} from '@selectors/Account';
import React, {useCallback, useRef} from 'react';

type TaskDescriptionPageProps = WithReportOrNotFoundProps & WithCurrentUserPersonalDetailsProps;

function TaskDescriptionPage({report, currentUserPersonalDetails}: TaskDescriptionPageProps) {
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.REPORT_DESCRIPTION.path);
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const [delegateEmail] = useOnyx(ONYXKEYS.ACCOUNT, {selector: delegateEmailSelector});
    const accountIDToName = useMentionedAccountIDToNameMap(report?.description);

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.EDIT_TASK_FORM>): FormInputErrors<typeof ONYXKEYS.FORMS.EDIT_TASK_FORM> => {
        const errors = {};
        const taskDescriptionLength = getCommentLength(values.description);
        if (values?.description && taskDescriptionLength > CONST.DESCRIPTION_LIMIT) {
            addErrorMessage(errors, 'description', translate('common.error.characterLimitExceedCounter', taskDescriptionLength, CONST.DESCRIPTION_LIMIT));
        }

        return errors;
    };

    const submit = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.EDIT_TASK_FORM>) => {
        if (values.description !== Parser.htmlToMarkdown(report?.description ?? '', {accountIDToName}) && !isEmptyObject(report)) {
            // Set the description of the report in the store and then call EditTask API
            // to update the description of the report on the server
            editTask(report, {description: values.description}, delegateEmail);
        }

        Navigation.goBack(backPath);
    };

    if (!isTaskReport(report)) {
        Navigation.isNavigationReady().then(() => {
            Navigation.goBack(backPath);
        });
    }
    const inputRef = useRef<AnimatedTextInputRef | null>(null);
    const focusTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    const isOpen = isOpenTaskReport(report);
    const isParentReportArchived = useReportIsArchived(report?.parentReportID);
    const canActuallyModifyTask = canModifyTask(report, currentUserPersonalDetails.accountID, isParentReportArchived);
    const isTaskNonEditable = isTaskReport(report) && (!canActuallyModifyTask || !isOpen);

    useFocusEffect(
        useCallback(() => {
            focusTimeoutRef.current = setTimeout(() => {
                if (inputRef.current) {
                    inputRef.current.focus();
                }
                return () => {
                    if (!focusTimeoutRef.current) {
                        return;
                    }
                    clearTimeout(focusTimeoutRef.current);
                };
            }, CONST.ANIMATED_TRANSITION);
        }, []),
    );

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom
            shouldEnableMaxHeight
            testID="TaskDescriptionPage"
        >
            <FullPageNotFoundView shouldShow={isTaskNonEditable}>
                <HeaderWithBackButtonAndTitle
                    title={translate('task.task')}
                    onBackButtonPress={() => Navigation.goBack(backPath)}
                />
                <FormProvider
                    shouldConstrainWebContentHeight
                    submitFlexEnabled={false}
                    style={[styles.flexGrow1, styles.ph5]}
                    formID={ONYXKEYS.FORMS.EDIT_TASK_FORM}
                    validate={validate}
                    onSubmit={submit}
                    submitButtonText={translate('common.save')}
                    enabledWhenOffline
                    shouldHideFixErrorsAlert
                >
                    <AutoGrowHeightInputContainer
                        shouldKeepMinimumHeight
                        style={[styles.mb4]}
                    >
                        {(maxAutoGrowHeight) => (
                            <InputWrapper
                                InputComponent={TextInput}
                                role={CONST.ROLE.PRESENTATION}
                                inputID={INPUT_IDS.DESCRIPTION}
                                name={INPUT_IDS.DESCRIPTION}
                                label={translate('newTaskPage.descriptionOptional')}
                                accessibilityLabel={translate('newTaskPage.descriptionOptional')}
                                defaultValue={Parser.htmlToMarkdown(report?.description ?? '', {accountIDToName})}
                                ref={(element: AnimatedTextInputRef | null) => {
                                    if (!element) {
                                        return;
                                    }
                                    if (!inputRef.current) {
                                        updateMultilineInputRange(inputRef.current);
                                    }
                                    inputRef.current = element;
                                }}
                                autoGrowHeight
                                maxAutoGrowHeight={maxAutoGrowHeight}
                                shouldSubmitForm
                                type="markdown"
                            />
                        )}
                    </AutoGrowHeightInputContainer>
                </FormProvider>
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

const ComponentWithCurrentUserPersonalDetails = withCurrentUserPersonalDetails(TaskDescriptionPage);

export default withReportOrNotFound()(ComponentWithCurrentUserPersonalDetails);
