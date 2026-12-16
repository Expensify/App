/** Whether the member can book travel, on the member profile, picked from a dropdown anchored to the field */
import DropdownField from '@components/DropdownField';
import type {ValuePickerItem} from '@components/ValuePicker/types';
import ValuePickerPopover from '@components/ValuePicker/ValuePickerPopover';

import useLocalize from '@hooks/useLocalize';

import {setPolicyTravelMemberAccess} from '@libs/actions/Policy/Travel';
import ComposerFocusManager from '@libs/ComposerFocusManager';
import Navigation from '@libs/Navigation/Navigation';
import {canMemberUseTravel} from '@libs/PolicyUtils';
import {getTravelMemberAccessName, getTravelMemberAccessOptions} from '@libs/TravelMemberOptionUtils';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import {Keyboard} from 'react-native';

type MemberTravelAccessFieldProps = {
    /** Workspace the member belongs to */
    policy: OnyxEntry<Policy>;

    /** Login of the member whose travel access is shown */
    memberLogin: string;

    /** Account ID of the member whose travel access is shown */
    accountID: number;

    /** Whether the current user can change the member's travel access */
    canEdit: boolean;
};

function MemberTravelAccessField({policy, memberLogin, accountID, canEdit}: MemberTravelAccessFieldProps) {
    const {translate} = useLocalize();
    const canUseTravel = canMemberUseTravel(policy, memberLogin);
    const options = getTravelMemberAccessOptions(translate, canUseTravel);

    const items: ValuePickerItem[] = options.map((option) => ({
        value: option.keyForList,
        label: option.text,
        description: option.alternateText,
    }));

    const saveTravelAccess = (value: string | undefined) => {
        const enabled = options.find((option) => option.keyForList === value)?.value;
        if (enabled === undefined || enabled === canUseTravel) {
            return;
        }
        setPolicyTravelMemberAccess(policy, [{email: memberLogin, accountID}], enabled);
    };

    const openTravelAccessPage = () => {
        if (!policy?.id) {
            return;
        }
        Navigation.navigate(ROUTES.WORKSPACE_MEMBER_TRAVEL_ACCESS.getRoute(policy.id, accountID));
    };

    return (
        <DropdownField
            name={translate('workspace.moreFeatures.travel.members.travelAccess')}
            value={getTravelMemberAccessName(translate, canUseTravel)}
            onPress={openTravelAccessPage}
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
                    title={translate('workspace.moreFeatures.travel.members.travelAccess')}
                    backButtonSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_TRAVEL_ACCESS_DROPDOWN_BACK_BUTTON}
                    items={items}
                    selectedItem={items.find((item) => item.value === options.find((option) => option.isSelected)?.keyForList)}
                    onItemSelected={(item) => saveTravelAccess(item.value)}
                />
            )}
            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_TRAVEL_ACCESS}
            testID="member-travel-access-menu-item"
        />
    );
}

export default MemberTravelAccessField;
