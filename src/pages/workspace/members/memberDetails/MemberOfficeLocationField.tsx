/** The member's office location on the member profile, picked from a dropdown anchored to the field */
import DropdownField from '@components/DropdownField';
import type {ValuePickerItem} from '@components/ValuePicker/types';
import ValuePickerPopover from '@components/ValuePicker/ValuePickerPopover';

import useLocalize from '@hooks/useLocalize';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';

import ComposerFocusManager from '@libs/ComposerFocusManager';
import Navigation from '@libs/Navigation/Navigation';
import {getAssignableOfficeLocations, getMemberOfficeLocation} from '@libs/OfficeLocationUtils';

import {updateEmployeeOfficeLocation} from '@userActions/Policy/DistanceRate';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import {Keyboard} from 'react-native';

type MemberOfficeLocationFieldProps = {
    /** Workspace the member belongs to */
    policy: OnyxEntry<Policy>;

    /** Login of the member whose office location is shown */
    memberLogin: string;

    /** Account ID of the member whose office location is shown */
    accountID: number;

    /** Whether the current user can change the member's office location */
    canEdit: boolean;
};

function MemberOfficeLocationField({policy, memberLogin, accountID, canEdit}: MemberOfficeLocationFieldProps) {
    const {translate, localeCompare} = useLocalize();
    const [personalDetails] = usePersonalDetailsByIDs([accountID]);
    const officeLocations = getAssignableOfficeLocations(policy, translate, localeCompare);
    const currentOfficeLocation = getMemberOfficeLocation(officeLocations, policy?.employeeList?.[memberLogin]?.officeID);

    const items: ValuePickerItem[] = officeLocations.map((officeLocation) => ({
        value: officeLocation.officeID,
        label: translate('workspace.people.officeLocationWithAddress', {name: officeLocation.name, address: officeLocation.address}),
    }));

    const saveOfficeLocation = (officeID: string | undefined) => {
        // Picking the member's current office leaves them as they are, so a member following the primary office keeps following it
        if (!officeID || officeID === currentOfficeLocation?.officeID) {
            return;
        }
        updateEmployeeOfficeLocation(policy, [accountID], officeID, personalDetails);
    };

    const openOfficeLocationPage = () => {
        if (!policy?.id) {
            return;
        }
        Navigation.navigate(ROUTES.WORKSPACE_MEMBER_OFFICE_LOCATION.getRoute(policy.id, accountID));
    };

    return (
        <DropdownField
            name={translate('workspace.people.officeLocation')}
            value={currentOfficeLocation ? translate('workspace.people.officeLocationWithAddress', {name: currentOfficeLocation.name, address: currentOfficeLocation.address}) : ''}
            onPress={openOfficeLocationPage}
            shouldOpenInDropdown
            // A custom field keeps its keyboard up when this row is tapped, so it closes first. Otherwise the bottom sheet opens above the keyboard.
            onOpen={() => {
                ComposerFocusManager.blurActiveInput();
                Keyboard.dismiss();
            }}
            isInteractive={canEdit}
            renderDropdown={(dropdownProps) => (
                <ValuePickerPopover
                    {...dropdownProps}
                    shouldFitContentHeight
                    shouldShowHeader
                    title={translate('workspace.people.officeLocation')}
                    backButtonSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_OFFICE_LOCATION_DROPDOWN_BACK_BUTTON}
                    items={items}
                    selectedItem={items.find((item) => item.value === currentOfficeLocation?.officeID)}
                    onItemSelected={(item) => saveOfficeLocation(item.value)}
                />
            )}
            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_OFFICE_LOCATION}
            testID="member-office-location-menu-item"
        />
    );
}

export default MemberOfficeLocationField;
