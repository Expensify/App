import {ListFilterHeightContextProvider} from '@components/Search/FilterComponents/ListFilterHeightContext';
import WorkspaceSelector from '@components/Search/FilterComponents/WorkspaceSelector';
import BasePopup from '@components/Search/FilterDropdowns/BasePopup';
import DropdownButton from '@components/Search/FilterDropdowns/DropdownButton';
import type {PopoverComponentProps} from '@components/Search/FilterDropdowns/FilterPopupButton';
import useFilterWorkspaceValue from '@components/Search/hooks/useFilterWorkspaceValue';

import useLocalize from '@hooks/useLocalize';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import React, {useState} from 'react';

import type {InsightsControlPopoverProps, InsightsControlProps} from './insightsControls';

type InsightsWorkspacePopupProps = {
    label: string;

    /** Workspaces the dashboard is scoped to, empty for all of them */
    value: string[];

    onChange: (policyIDs: string[]) => void;
    closeOverlay: () => void;

    /** Shows a back button in the popup header that calls this */
    onBackButtonPress?: () => void;

    /** Limits the list to the workspaces the dashboard reports on */
    isPolicyAvailable?: (policy: Policy) => boolean;
};

type InsightsWorkspaceControlProps = InsightsControlProps<string[]> & {
    /** Limits the list to the workspaces the dashboard reports on, or lists every workspace when absent */
    isPolicyAvailable?: (policy: Policy) => boolean;

    /** Shows a remove button on the pill that calls this */
    onClosePress?: () => void;
};

function InsightsWorkspacePopup({label, value, onChange, closeOverlay, onBackButtonPress, isPolicyAvailable}: InsightsWorkspacePopupProps) {
    const [selectedPolicyIDs, setSelectedPolicyIDs] = useState(value);

    const applyChanges = () => {
        onChange(selectedPolicyIDs);
        closeOverlay();
    };

    const resetChanges = () => {
        onChange([]);
        closeOverlay();
    };

    return (
        <BasePopup
            label={label}
            onApply={applyChanges}
            onReset={resetChanges}
            onBackButtonPress={onBackButtonPress}
            applySentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_POPUP_APPLY.WORKSPACE}
            resetSentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_POPUP_RESET.WORKSPACE}
        >
            <ListFilterHeightContextProvider>
                <WorkspaceSelector
                    value={selectedPolicyIDs}
                    onChange={(policyIDs) => setSelectedPolicyIDs(policyIDs ?? [])}
                    isPolicyAvailable={isPolicyAvailable}
                />
            </ListFilterHeightContextProvider>
        </BasePopup>
    );
}

function InsightsWorkspaceControl({value, onChange, isPolicyAvailable, onClosePress, popoverAnchorAlignment}: InsightsWorkspaceControlProps & InsightsControlPopoverProps) {
    const {translate} = useLocalize();
    const workspaceNames = useFilterWorkspaceValue(value);
    const label = translate('workspace.common.workspace');

    const workspacePopover = ({closeOverlay}: PopoverComponentProps) => (
        <InsightsWorkspacePopup
            label={label}
            value={value}
            onChange={onChange}
            closeOverlay={closeOverlay}
            isPolicyAvailable={isPolicyAvailable}
        />
    );

    return (
        <DropdownButton
            label={label}
            value={workspaceNames || null}
            sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.CONTROL_WORKSPACE}
            popoverAnchorAlignment={popoverAnchorAlignment}
            PopoverComponent={workspacePopover}
            onClosePress={onClosePress}
        />
    );
}

export default InsightsWorkspaceControl;
export {InsightsWorkspacePopup};
