import DropdownField from '@components/DropdownField';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import {useConfirmationFields} from '@components/MoneyRequestConfirmationFields/context';
import {SELECTION_LIST_POPOVER_HEADER_HEIGHT} from '@components/SelectionListPopoverHeader';
import UserPills from '@components/UserPills';

import useAttendees from '@hooks/useAttendees';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsForLogins} from '@hooks/usePersonalDetails';

import {enrichAndSortAttendees, getAttendeeLogins} from '@libs/AttendeeUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {getAttendeesListDisplayString} from '@libs/TransactionUtils';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import type {IOUAction, IOUType} from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {authTokenTypeSelector} from '@selectors/Session';
import React from 'react';
import {View} from 'react-native';

import AttendeeFieldDropdown from './AttendeeFieldDropdown';
import ExpenseFieldContainer from './ExpenseFieldContainer';
import {useExpenseFormLayout} from './ExpenseFormLayoutContext';
import {attendeeSliceSelector} from './selectors';
import useTransactionSelector from './useTransactionSelector';

type AttendeeFieldProps = {
    formattedAmountPerAttendee: string;
    isReadOnly: boolean;
    transactionID: string | undefined;
    action: IOUAction;
    iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
    reportID: string;

    /** The attendees entry of the errors a blocked confirm revealed, from `getConfirmationFieldErrors` */
    fieldError: TranslationPaths | undefined;
};

function AttendeeField({formattedAmountPerAttendee, isReadOnly, transactionID, action, iouType, reportID, fieldError}: AttendeeFieldProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {shouldUseDropdownRows} = useExpenseFormLayout();
    const {translate, localeCompare, formatPhoneNumber} = useLocalize();
    const {didConfirm, fieldViewRefs, onActiveFieldChange} = useConfirmationFields();
    const errorText = fieldError ? translate(fieldError) : '';

    const attendeeSlice = useTransactionSelector(transactionID, attendeeSliceSelector);

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- useAttendees forwards this slice to useReportOwnerAsAttendee and the shared isExpenseUnreported type guard, which expects full Transaction
    const rawIouAttendees = useAttendees(attendeeSlice as OnyxEntry<OnyxTypes.Transaction>);
    const attendeeLogins = getAttendeeLogins(rawIouAttendees);
    const [attendeePersonalDetails] = usePersonalDetailsForLogins(attendeeLogins);
    const iouAttendees = enrichAndSortAttendees(rawIouAttendees, attendeePersonalDetails, localeCompare);

    // The row uses this as its placeholder and as its accessibility label too, so it cannot carry a trailing space.
    const attendeesDescription =
        iouAttendees?.length && iouAttendees.length > 1 && formattedAmountPerAttendee
            ? `${translate('iou.attendees')} · ${formattedAmountPerAttendee} ${translate('common.perPerson')}`
            : translate('iou.attendees');
    const attendeesAccessibilityLabel = `${translate('iou.attendees')}, ${Array.isArray(iouAttendees) ? getAttendeesListDisplayString(iouAttendees, formatPhoneNumber) : ''}`;
    const attendeePills = Array.isArray(iouAttendees) ? (
        <UserPills
            users={iouAttendees.map((a) => ({
                avatar: a?.avatarUrl,
                displayName: a?.displayName ?? a?.email ?? '',
                accountID: a?.accountID,
                email: a?.email,
            }))}
            maxVisible={isReadOnly ? iouAttendees.length : undefined}
        />
    ) : undefined;

    const openAttendeePage = () => {
        if (!transactionID) {
            return;
        }

        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_ATTENDEE.getRoute(action, iouType, transactionID, reportID)));
    };

    // The dropdown writes the applied selection to the draft, so it stays closed once the expense is submitted and the
    // draft is on its way out, as the category, tag and tax dropdowns do. A saved expense being edited keeps the full page,
    // which saves once through the API with the expense's report and policy in hand.
    const shouldOpenInDropdown = !!transactionID && !isReadOnly && !didConfirm && action !== CONST.IOU.ACTION.EDIT;

    return (
        <View ref={fieldViewRefs?.attendees}>
            {shouldUseDropdownRows ? (
                <ExpenseFieldContainer>
                    <DropdownField
                        name={attendeesDescription}
                        valueComponent={attendeePills}
                        // The creator is always an attendee, so the row reads as filled in from the start.
                        hasValueComponent
                        accessibilityLabel={attendeesAccessibilityLabel}
                        errorText={errorText}
                        onPress={openAttendeePage}
                        onOpen={onActiveFieldChange}
                        shouldOpenInDropdown={shouldOpenInDropdown}
                        listHeaderHeight={SELECTION_LIST_POPOVER_HEADER_HEIGHT}
                        renderDropdown={(dropdownProps) =>
                            !!transactionID && (
                                <AttendeeFieldDropdown
                                    {...dropdownProps}
                                    transactionID={transactionID}
                                    iouType={iouType}
                                />
                            )
                        }
                        isInteractive={!isReadOnly}
                        sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.ATTENDEES_FIELD}
                    />
                </ExpenseFieldContainer>
            ) : (
                <MenuItem.Root
                    onPress={isReadOnly ? undefined : callIfAuthenticated(openAttendeePage, session)}
                    accessibilityLabel={attendeesAccessibilityLabel}
                    sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.ATTENDEES_FIELD}
                >
                    <MenuItem.Row>
                        <MenuItemField.Content name={attendeesDescription}>{attendeePills}</MenuItemField.Content>
                        {(!!errorText || !isReadOnly) && (
                            <MenuItem.Trailing>
                                {!!errorText && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                                {!isReadOnly && <MenuItem.Chevron />}
                            </MenuItem.Trailing>
                        )}
                    </MenuItem.Row>
                    {!!errorText && (
                        <MenuItem.HelpText
                            isError
                            message={errorText}
                        />
                    )}
                </MenuItem.Root>
            )}
        </View>
    );
}

export default AttendeeField;
