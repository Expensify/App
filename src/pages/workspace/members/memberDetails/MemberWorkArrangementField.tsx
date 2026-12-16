/** The member's work arrangement on the member profile, picked from a dropdown anchored to the field */
import DropdownField from '@components/DropdownField';
import type {ValuePickerItem} from '@components/ValuePicker/types';
import ValuePickerPopover from '@components/ValuePicker/ValuePickerPopover';

import useLocalize from '@hooks/useLocalize';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';

import ComposerFocusManager from '@libs/ComposerFocusManager';
import Navigation from '@libs/Navigation/Navigation';
import {getEffectiveWorkArrangement, getWorkArrangementLabel} from '@libs/WorkArrangementUtils';

import {setEmployeeWorkArrangement} from '@userActions/Policy/DistanceRate';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import {Keyboard} from 'react-native';

const OFFICE_BASED = 'office-based';
const NO_REGULAR_WORKSPACE = 'no-regular-workspace';

type MemberWorkArrangementFieldProps = {
    /** Workspace the member belongs to */
    policy: OnyxEntry<Policy>;

    /** Login of the member whose work arrangement is shown */
    memberLogin: string;

    /** Account ID of the member whose work arrangement is shown */
    accountID: number;

    /** Whether the current user can change the member's work arrangement */
    canEdit: boolean;
};

function MemberWorkArrangementField({policy, memberLogin, accountID, canEdit}: MemberWorkArrangementFieldProps) {
    const {translate} = useLocalize();
    const [personalDetails] = usePersonalDetailsByIDs([accountID]);
    const isOffice = getEffectiveWorkArrangement(policy?.employeeList?.[memberLogin]?.hasOfficeWorkArrangement, policy?.commuterExclusions?.isOfficeWorkArrangement);

    const items: ValuePickerItem[] = [
        {
            value: OFFICE_BASED,
            label: getWorkArrangementLabel(translate, true),
            description: translate('workspace.people.workArrangementPage.optionOfficeBasedHelp'),
        },
        {
            value: NO_REGULAR_WORKSPACE,
            label: getWorkArrangementLabel(translate, false),
            description: translate('workspace.people.workArrangementPage.optionNoRegularWorkspaceHelp'),
        },
    ];

    const saveWorkArrangement = (value: string | undefined) => {
        const newIsOffice = value === OFFICE_BASED;
        if (!value || newIsOffice === isOffice) {
            return;
        }
        setEmployeeWorkArrangement(policy, [accountID], newIsOffice, personalDetails);
    };

    const openWorkArrangementPage = () => {
        if (!policy?.id) {
            return;
        }
        Navigation.navigate(ROUTES.WORKSPACE_MEMBER_WORK_ARRANGEMENT.getRoute(policy.id, accountID));
    };

    return (
        <DropdownField
            name={translate('workspace.people.workArrangement')}
            value={getWorkArrangementLabel(translate, isOffice)}
            onPress={openWorkArrangementPage}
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
                    title={translate('workspace.people.workArrangementPage.title')}
                    backButtonSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_WORK_ARRANGEMENT_DROPDOWN_BACK_BUTTON}
                    items={items}
                    alternateNumberOfSupportedLines={2}
                    selectedItem={items.find((item) => item.value === (isOffice ? OFFICE_BASED : NO_REGULAR_WORKSPACE))}
                    onItemSelected={(item) => saveWorkArrangement(item.value)}
                />
            )}
            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_WORK_ARRANGEMENT}
            testID="member-work-arrangement-menu-item"
        />
    );
}

export default MemberWorkArrangementField;
