import useContinueOfflineModal from '@components/DynamicForm/hooks/useContinueOfflineModal';
import type {DynamicFormSubPageProps} from '@components/DynamicForm/types';
import getContentFields from '@components/DynamicForm/utils/getContentFields';
import getDynamicFieldErrors from '@components/DynamicForm/utils/getDynamicFieldErrors';
import getLocalizedText from '@components/DynamicForm/utils/getLocalizedText';
import getPageTitle from '@components/DynamicForm/utils/getPageTitle';
import hasGivenSensitiveAnswer from '@components/DynamicForm/utils/hasGivenSensitiveAnswer';
import isSensitiveField from '@components/DynamicForm/utils/isSensitiveField';
import isSupportedField from '@components/DynamicForm/utils/isSupportedField';
import toDynamicFormValues from '@components/DynamicForm/utils/toDynamicFormValues';
import FormProvider from '@components/Form/FormProvider';
import FormHelpMessage from '@components/FormHelpMessage';
import Text from '@components/Text';
import TextLink from '@components/TextLink';

import useAccessibilityAnnouncement from '@hooks/useAccessibilityAnnouncement';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';

import DynamicFormFields from './DynamicFormFields';

/** One page of a dynamic form flow: its title and description, its fields and a Next button */
function DynamicFormFieldsPage({
    currentPageName,
    isEditing,
    isLastPage,
    onNext,
    formID,
    pages,
    allFields,
    values,
    currency,
    maxFileSize,
    onRefreshRequirements,
    onPageSubmit,
    onOpenListItemEditor,
    onListItemsChange,
    isSubmitting,
    submitError,
    fieldHint,
    isRefreshingRequirements,
    refreshError,
    onRetryRefresh,
    shouldDisableNextWhenOffline,
    onSaveForLater,
    markUnfinishedForm,
    validatePage,
}: DynamicFormSubPageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {showContinueOfflineModal} = useContinueOfflineModal();
    const {isOffline} = useNetwork();
    const pageSubmitError = isLastPage ? submitError : undefined;
    const pageError = pageSubmitError ?? refreshError;
    // Try again sends the refresh again, so it only goes with the refresh's own error. Offline the request would never be answered and the form would wait on it,
    // so the link is hidden, as the fields that refresh are disabled.
    const shouldShowRetry = !pageSubmitError && !!refreshError && !!onRetryRefresh && !isOffline;
    // FormHelpMessage does not announce a message drawn as children, so VoiceOver is told here as it is for a plain message. Web and Android read the alert role below.
    useAccessibilityAnnouncement(refreshError, shouldShowRetry);
    const page = pages.find((candidate) => candidate.key === currentPageName);
    if (!page) {
        return null;
    }
    // A sensitive list lives in memory, which the editor page and a removal update, so the form's own copy of it may be stale
    const pageKeys = new Set(getContentFields(page.content).map((field) => field.key));
    const memoryListValues = Object.fromEntries(
        allFields.filter((field) => field.type === 'list' && isSensitiveField(field) && pageKeys.has(field.key)).map((field) => [field.key, values[field.key]]),
    );
    const withInputValues = (inputValues: unknown) => ({...values, ...toDynamicFormValues(inputValues), ...memoryListValues});

    return (
        <FormProvider
            formID={formID}
            submitButtonText={translate(isEditing || isLastPage ? 'common.confirm' : 'common.next')}
            validate={(inputValues) => {
                const currentValues = withInputValues(inputValues);
                // A field's own error, such as a missing answer, says more than a check of the whole page
                return {...validatePage?.(page, currentValues), ...getDynamicFieldErrors(getContentFields(page.content), currentValues, translate, allFields)};
            }}
            onSubmit={(inputValues) => {
                // Enter in a field submits past the disabled button
                if (refreshError) {
                    return;
                }
                const pageValues = toDynamicFormValues(inputValues);
                onPageSubmit(page, pageValues);
                onNext(pageValues);
            }}
            style={[styles.mh5, styles.flexGrow1, styles.mt3]}
            submitButtonStyles={styles.mb0}
            keyboardSubmitBehavior={CONST.KEYBOARD_SUBMIT_BEHAVIOR.SUBMIT_ONLY}
            // A failed refresh leaves fields that do not match the answer that asked for it, so the user tries again before moving on
            isSubmitDisabled={!!refreshError}
            // An offline request is saved to disk, so the last page submits only online, as the confirmation page does. A flow that saves each page asks for it on every page.
            enabledWhenOffline={!isLastPage && !shouldDisableNextWhenOffline}
            // The page passed its checks by now. The last page also sends the form, so a gap on an earlier page is opened first, as it is online, since the
            // connection would not let the user go on. Try again submits again once the connection is back, so the page is checked and saved as usual.
            onSubmitWhenOffline={
                onSaveForLater
                    ? (submitNow, inputValues) => {
                          if (isLastPage && markUnfinishedForm(inputValues)) {
                              return;
                          }
                          showContinueOfflineModal({
                              onSaveForLater,
                              onContinue: submitNow,
                              hasGivenSensitiveAnswer: hasGivenSensitiveAnswer(getContentFields(page.content).filter(isSupportedField), withInputValues(inputValues), allFields),
                          });
                      }
                    : undefined
            }
            // Without a confirmation page the last page sends the form, so it shows the request's progress and error as the confirmation page does.
            // A refresh can change the fields on any page, so Next waits for it everywhere.
            isLoading={(isLastPage && !!isSubmitting) || !!isRefreshingRequirements}
            footerContent={
                // Same message and spacing as the form's own alert, so an error from the server looks like one found locally. It announces itself.
                pageError ? (
                    <FormHelpMessage
                        message={pageError}
                        style={styles.mb3}
                    >
                        {shouldShowRetry ? (
                            <Text
                                style={[styles.formError, styles.mb0]}
                                role={CONST.ROLE.ALERT}
                                accessibilityLiveRegion="assertive"
                            >
                                {`${refreshError} `}
                                <TextLink
                                    variant="label"
                                    onPress={onRetryRefresh}
                                    sentryLabel={CONST.SENTRY_LABEL.DYNAMIC_FORM.REFRESH_RETRY}
                                >
                                    {translate('common.tryAgain')}
                                </TextLink>
                            </Text>
                        ) : undefined}
                    </FormHelpMessage>
                ) : undefined
            }
            shouldRenderFooterAboveSubmit
        >
            {({inputValues}) => {
                const currentValues = withInputValues(inputValues);
                const title = getPageTitle(page, currentValues, translate, allFields);
                const hasOwnTitle = !!getLocalizedText(translate, page.titleKey, page.title);
                const description = getLocalizedText(translate, page.descriptionKey, page.description);
                return (
                    <>
                        {!!title && (
                            <Text
                                style={[styles.textHeadlineLineHeightXXL, description ? styles.mb3 : styles.mb6]}
                                accessibilityRole={CONST.ROLE.HEADER}
                                aria-level={2}
                            >
                                {title}
                            </Text>
                        )}
                        {!!description && <Text style={[styles.textSupporting, styles.mb6]}>{description}</Text>}
                        <DynamicFormFields
                            content={page.content}
                            allFields={allFields}
                            isLoneFieldInHeadline={!hasOwnTitle}
                            values={currentValues}
                            currency={currency}
                            maxFileSize={maxFileSize}
                            onRefreshRequirements={onRefreshRequirements}
                            onOpenListItemEditor={onOpenListItemEditor}
                            onListItemsChange={onListItemsChange}
                            isRefreshingRequirements={isRefreshingRequirements}
                            fieldHint={fieldHint}
                        />
                    </>
                );
            }}
        </FormProvider>
    );
}

export default DynamicFormFieldsPage;
