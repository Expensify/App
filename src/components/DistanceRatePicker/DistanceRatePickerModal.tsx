/**
 * The distance rate list in a container anchored to a row: a pop-over on a wide layout, a bottom sheet on a narrow one.
 * Picking a rate hands it to `onSelected` and closes the container, as the category and tax lists do.
 */
import AnchoredSelectionListPopover from '@components/AnchoredSelectionListPopover';
import type {AnchoredSelectionListPopoverProps} from '@components/AnchoredSelectionListPopover';

import useLocalize from '@hooks/useLocalize';

import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import {getRateID} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import type {Policy, Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';

import DistanceRatePicker from '.';

type DistanceRatePickerModalProps = {
    /** The workspace whose rates the list offers */
    policy: OnyxEntry<Policy>;

    /** The distance expense the rate is picked for */
    transaction: OnyxEntry<Transaction>;

    /** The rate the list marks as picked */
    selectedRateID: string | undefined;

    /** Called with the rate the user taps, also when it is the one already picked */
    onSelected: (customUnitRateID: string) => void;
} & Omit<AnchoredSelectionListPopoverProps, 'optionCount' | 'isSearchable' | 'title' | 'backButtonSentryLabel' | 'headerActions' | 'children'>;

function DistanceRatePickerModal({policy, transaction, selectedRateID, onSelected, onClose, ...popoverProps}: DistanceRatePickerModalProps) {
    const {translate} = useLocalize();
    // The list shows one row per enabled rate, plus the expense's own rate when the workspace has disabled it.
    const rateCount = Object.keys(DistanceRequestUtils.getMileageRates(policy, false, getRateID(transaction))).length;

    return (
        <AnchoredSelectionListPopover
            {...popoverProps}
            onClose={onClose}
            optionCount={rateCount}
            isSearchable={false}
            title={translate('common.rate')}
            backButtonSentryLabel={CONST.SENTRY_LABEL.DISTANCE_RATE_PICKER_MODAL.BACK_BUTTON}
        >
            <DistanceRatePicker
                policy={policy}
                transaction={transaction}
                selectedRateID={selectedRateID}
                onSelectRow={(customUnitRateID) => {
                    onSelected(customUnitRateID);
                    onClose();
                }}
            />
        </AnchoredSelectionListPopover>
    );
}

export default DistanceRatePickerModal;
