import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import {updateBulkEditDraftTransaction} from '@libs/actions/IOU/BulkEdit';
import Navigation from '@libs/Navigation/Navigation';

import MoneyRequestAttendeeSelector from '@pages/iou/request/MoneyRequestAttendeeSelector';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import type {Attendee} from '@src/types/onyx/IOU';

import {deepEqual} from 'fast-equals';
import React, {useState} from 'react';

type SearchEditMultipleAttendeesPageProps = {
    /** Where to return when the page opens from a flow other than Search, whose screen underneath isn't on the stack after a refresh */
    backPath?: Route;
};

function SearchEditMultipleAttendeesPage({backPath}: SearchEditMultipleAttendeesPageProps) {
    const {translate} = useLocalize();
    const [draftTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID}`);
    const [attendees, setAttendees] = useState<Attendee[]>(() => draftTransaction?.comment?.attendees ?? []);

    const saveAttendees = () => {
        if (attendees.length <= 0) {
            return;
        }

        const currentAttendees = draftTransaction?.comment?.attendees ?? [];
        if (deepEqual(currentAttendees, attendees)) {
            Navigation.goBack(backPath);
            return;
        }

        updateBulkEditDraftTransaction({comment: {attendees}});
        Navigation.goBack(backPath);
    };

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom
            shouldEnableMaxHeight
            testID="SearchEditMultipleAttendeesPage"
        >
            <HeaderWithBackButtonAndTitle
                title={translate('iou.attendees')}
                onBackButtonPress={() => Navigation.goBack(backPath)}
            />
            <MoneyRequestAttendeeSelector
                onFinish={saveAttendees}
                onAttendeesAdded={setAttendees}
                attendees={attendees}
                iouType={CONST.IOU.TYPE.SUBMIT}
                shouldDeferEmptySelectionError
            />
        </ScreenWrapper>
    );
}

export default SearchEditMultipleAttendeesPage;
