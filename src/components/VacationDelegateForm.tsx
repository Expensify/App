import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useInitialSelection from '@hooks/useInitialSelection';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import DateUtils from '@libs/DateUtils';
import {
    formatVacationDelegateClearDateTime,
    getActiveVacationDelegate,
    getVacationDelegateClearAfter,
    getVacationDelegateClearDate,
    getVacationDelegateClearDateTime,
    getVacationDelegateLocalClearDateTime,
    isVacationDelegateClearAfterTooSoon,
    isVacationDelegateClearDatePassed,
    isVacationDelegateTimezoneSupported,
} from '@libs/VacationDelegateUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/VacationDelegateForm';
import type {Errors, PendingAction} from '@src/types/onyx/OnyxCommon';
import type {SelectedTimezone} from '@src/types/onyx/PersonalDetails';
import type {BaseVacationDelegate} from '@src/types/onyx/VacationDelegate';

import React from 'react';
import {View} from 'react-native';

import type {FormInputErrors, FormOnyxValues} from './Form/types';

import DatePicker from './DatePicker';
import FormProvider from './Form/FormProvider';
import InputWrapper from './Form/InputWrapper';
import MenuItemAction from './MenuItem/presets/MenuItemAction';
import OfflineWithFeedback from './OfflineWithFeedback';
import Text from './Text';
import TimeModalPicker from './TimeModalPicker';
import VacationDelegateMenuItem from './VacationDelegateMenuItem';

type VacationDelegateFormProps = {
    /** The saved vacation delegate */
    vacationDelegate?: BaseVacationDelegate;

    /** Text shown above the form */
    description?: string;

    /**
     * Timezone the clear date and time are picked in. Defaults to the current user's Profile timezone.
     * A domain admin passes the member's, so the delegate clears at the end of the vacationer's day, not the admin's.
     */
    timezone?: SelectedTimezone;

    /**
     * Error shown on the clear date when the timezone can't be read. Defaults to asking the current user to fix their own Profile timezone.
     * A domain admin can't edit the member's Profile, so the domain page passes one that asks the member instead.
     */
    unsupportedTimezoneError?: string;

    /** Opens the member selection screen. The picked member is stored in the form draft. */
    onChangeDelegate: () => void;

    /**
     * Saves the picked delegate
     * @param delegate - Login of the picked delegate
     * @param clearAfter - UTC datetime (yyyy-MM-dd HH:mm:ss) when the delegate clears, or undefined when it never clears
     */
    onSubmit: (delegate: string, clearAfter: string | undefined) => void;

    /** Removes the saved delegate */
    onRemove: () => void;

    /** Errors left by the last change to the saved delegate */
    errors?: Errors;

    /** Pending action of the last change to the saved delegate */
    pendingAction?: PendingAction;

    /** Dismisses `errors` */
    onCloseError?: () => void;

    /** Whether the save request is still running, which shows the spinner on the Save button */
    isLoading?: boolean;

    /** Whether a new delegate can be saved offline */
    isNewDelegateEnabledWhenOffline?: boolean;
};

function VacationDelegateForm({
    vacationDelegate,
    description,
    timezone: timezoneProp,
    unsupportedTimezoneError,
    onChangeDelegate,
    onSubmit,
    onRemove,
    errors,
    pendingAction,
    onCloseError,
    isLoading = false,
    isNewDelegateEnabledWhenOffline = true,
}: VacationDelegateFormProps) {
    const styles = useThemeStyles();
    const {translate, dateFnsLocale, getLocalDateFromDatetime} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['CalendarSolid', 'Trashcan']);
    const {timezone: currentUserTimezone} = useCurrentUserPersonalDetails();
    const timezone = timezoneProp ?? currentUserTimezone?.selected;
    const [draftValues] = useOnyx(ONYXKEYS.FORMS.VACATION_DELEGATE_FORM_DRAFT);

    const savedDelegate = getActiveVacationDelegate(vacationDelegate);
    // Remove reflects the delegate saved when the form opened. Otherwise the optimistic write from this form's own Save
    // would make the button appear while the request runs and the RHP closes.
    const savedDelegateOnOpen = useInitialSelection(savedDelegate);
    const savedClearDateTime = savedDelegate ? getVacationDelegateClearDateTime(vacationDelegate?.clearAfter, timezone) : '';
    const savedClearDate = savedDelegate ? getVacationDelegateClearDate(vacationDelegate?.clearAfter, timezone) : '';
    // an empty draft means no member was picked yet
    const delegate = draftValues?.[INPUT_IDS.DELEGATE] || savedDelegate;
    const clearDate = draftValues?.[INPUT_IDS.CLEAR_AFTER_DATE] ?? savedClearDate;
    const formattedClearDateTime = formatVacationDelegateClearDateTime(
        getVacationDelegateLocalClearDateTime(clearDate, draftValues?.[INPUT_IDS.CLEAR_AFTER_TIME] ?? savedClearDateTime),
        dateFnsLocale,
    );

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.VACATION_DELEGATE_FORM>): FormInputErrors<typeof ONYXKEYS.FORMS.VACATION_DELEGATE_FORM> => {
        const formErrors: FormInputErrors<typeof ONYXKEYS.FORMS.VACATION_DELEGATE_FORM> = {};
        if (!values[INPUT_IDS.CLEAR_AFTER_DATE]) {
            return formErrors;
        }

        // A Profile timezone can be any text. If it can't be converted, ask for a valid one instead of saving the wrong clear date
        if (!isVacationDelegateTimezoneSupported(timezone)) {
            formErrors[INPUT_IDS.CLEAR_AFTER_DATE] = unsupportedTimezoneError ?? translate('statusPage.vacationDelegate.unsupportedTimezone');
            return formErrors;
        }

        // Both checks read the picked date and time in the form's timezone, the same one clearAfter is built from, not the device's
        if (isVacationDelegateClearDatePassed(values[INPUT_IDS.CLEAR_AFTER_DATE], timezone)) {
            formErrors[INPUT_IDS.CLEAR_AFTER_DATE] = translate('common.error.dateInvalid');
        } else if (isVacationDelegateClearAfterTooSoon(getVacationDelegateClearAfter(values[INPUT_IDS.CLEAR_AFTER_DATE], values[INPUT_IDS.CLEAR_AFTER_TIME], timezone))) {
            formErrors[INPUT_IDS.CLEAR_AFTER_TIME] = translate('common.error.invalidTimeShouldBeFuture');
        }
        return formErrors;
    };

    const submit = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.VACATION_DELEGATE_FORM>) => {
        if (!delegate) {
            return;
        }

        onSubmit(delegate, getVacationDelegateClearAfter(values[INPUT_IDS.CLEAR_AFTER_DATE], values[INPUT_IDS.CLEAR_AFTER_TIME], timezone));
    };

    return (
        <FormProvider
            formID={ONYXKEYS.FORMS.VACATION_DELEGATE_FORM}
            style={styles.flexGrow1}
            onSubmit={submit}
            validate={validate}
            submitButtonText={translate('common.save')}
            submitButtonStyles={styles.ph5}
            isSubmitDisabled={!delegate}
            isLoading={isLoading}
            // The press spinner only resets when the screen regains focus, which the error modal never takes away, so it would stay on
            // after a failed save. The page drives the spinner through isLoading instead.
            shouldShowLoadingImmediatelyOnPress={false}
            enabledWhenOffline={isNewDelegateEnabledWhenOffline || delegate === savedDelegate}
            shouldHideFixErrorsAlert
        >
            {!!description && <Text style={[styles.mh5, styles.mb4]}>{description}</Text>}
            <VacationDelegateMenuItem
                vacationDelegate={{delegate}}
                label={translate('statusPage.vacationDelegate.chooseDelegate')}
                errors={errors}
                pendingAction={pendingAction}
                onCloseError={onCloseError}
                onPress={onChangeDelegate}
                sentryLabel={CONST.SENTRY_LABEL.VACATION_DELEGATE.CHOOSE_DELEGATE}
            />
            {/* The clear after date and time belong to the same pending save as the delegate, so they grey out with it */}
            <OfflineWithFeedback
                pendingAction={pendingAction}
                shouldHideOnDelete={false}
            >
                <View style={styles.ph5}>
                    {/* Shows the calendar icon while empty and the clear button once a date is picked, so the delegate can go back to never clearing.
                        The earliest day is today in the form's timezone, so it matches the validation even when the device is in another timezone. */}
                    <InputWrapper
                        InputComponent={DatePicker}
                        inputID={INPUT_IDS.CLEAR_AFTER_DATE}
                        label={translate('statusPage.vacationDelegate.clearAfterRecommended')}
                        defaultValue={savedClearDate}
                        minDate={getLocalDateFromDatetime(undefined, timezone)}
                        icon={icons.CalendarSolid}
                        shouldSaveDraft
                    />
                </View>
                {/* The time only means something once a day is picked. Until it is changed, the delegate clears at the end of that day. */}
                {!!clearDate && (
                    <View style={styles.mt2}>
                        <InputWrapper
                            InputComponent={TimeModalPicker}
                            inputID={INPUT_IDS.CLEAR_AFTER_TIME}
                            label={translate('statusPage.time')}
                            defaultValue={savedClearDateTime || DateUtils.getEndOfToday()}
                            shouldSaveDraft
                        />
                    </View>
                )}
                {/* The bottom margin matches the date input's own, so the remove button below sits the same distance from whichever is last */}
                {!!formattedClearDateTime && (
                    <Text style={[styles.mh5, styles.textLabelSupporting, styles.mt2, styles.mb2]}>{translate('statusPage.vacationDelegate.willClearOn', formattedClearDateTime)}</Text>
                )}
            </OfflineWithFeedback>
            {!!savedDelegateOnOpen && !!savedDelegate && (
                <View style={styles.mt4}>
                    <MenuItemAction
                        sentryLabel={CONST.SENTRY_LABEL.VACATION_DELEGATE.REMOVE}
                        title={translate('statusPage.vacationDelegate.removeDelegate')}
                        icon={icons.Trashcan}
                        onPress={onRemove}
                    />
                </View>
            )}
        </FormProvider>
    );
}

export default VacationDelegateForm;
