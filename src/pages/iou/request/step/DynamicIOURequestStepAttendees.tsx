import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useMoneyRequestUpdateParams from '@hooks/useMoneyRequestUpdateParams';
import useOnyx from '@hooks/useOnyx';
import usePressLoading from '@hooks/usePressLoading';
import useReportOwnerAsAttendee from '@hooks/useReportOwnerAsAttendee';
import useRestartOnReceiptFailure from '@hooks/useRestartOnReceiptFailure';
import useUpdateTransactionAttendees from '@hooks/useUpdateTransactionAttendees';

import closeFlowOnReturn from '@libs/Navigation/helpers/closeFlowOnReturn';
import Navigation from '@libs/Navigation/Navigation';
import runWithLoading from '@libs/runWithLoading';
import {getOriginalAttendees} from '@libs/TransactionUtils';

import MoneyRequestAttendeeSelector from '@pages/iou/request/MoneyRequestAttendeeSelector';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {Attendee} from '@src/types/onyx/IOU';

import {deepEqual} from 'fast-equals';
import React, {useEffect, useRef, useState} from 'react';

import type {WithWritableReportOrNotFoundProps} from './withWritableReportOrNotFound';

import StepScreenWrapper from './StepScreenWrapper';
import withWritableReportOrNotFound from './withWritableReportOrNotFound';

type DynamicIOURequestStepAttendeesProps = WithWritableReportOrNotFoundProps<typeof SCREENS.MONEY_REQUEST.DYNAMIC_STEP_ATTENDEES>;

function DynamicIOURequestStepAttendees({
    route: {
        params: {transactionID, reportID, iouType, action},
    },
    navigation,
}: DynamicIOURequestStepAttendeesProps) {
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.MONEY_REQUEST_ATTENDEE.path);
    const isEditing = action === CONST.IOU.ACTION.EDIT;
    // eslint-disable-next-line rulesdir/no-default-id-values
    const [transaction] = useOnyx(`${isEditing ? ONYXKEYS.COLLECTION.TRANSACTION : ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID || CONST.DEFAULT_NUMBER_ID}`);
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const updateParams = useMoneyRequestUpdateParams(transactionID, report);
    const {updateAttendees} = useUpdateTransactionAttendees({transactionID, transaction, updateParams, isEditing});
    const reportOwnerAsAttendee = useReportOwnerAsAttendee(transaction);
    const [attendees, setAttendees] = useState<Attendee[]>(() => getOriginalAttendees(transaction, reportOwnerAsAttendee));
    // The page can render again between the pick and the save, so the previous render can't tell what changed
    const [initialAttendees] = useState(attendees);
    const {translate} = useLocalize();
    useRestartOnReceiptFailure(transaction, reportID, iouType, action);

    // backPath briefly holds a transient redirect value before settling; MoneyRequestAttendeeSelector's
    // memo comparator ignores onFinish, so a stale closure can outlive the settle. Read via ref instead.
    const backPathRef = useRef(backPath);
    useEffect(() => {
        backPathRef.current = backPath;
    }, [backPath]);

    // The list confirms with its button, with Enter and with Ctrl+Enter, so the page starts the spinner for all three
    const {isLoading, startWithLoading} = usePressLoading();

    const navigateBackAfterSave = () => {
        // On a busy device the user can go back before the save runs, and going back again would close the screen they went back to
        if (!navigation.isFocused()) {
            closeFlowOnReturn(navigation);
            return;
        }
        Navigation.goBack(backPathRef.current, {shouldSkipFocusRestore: true});
    };

    const saveAttendees = () => {
        if (attendees.length <= 0) {
            return;
        }
        if (deepEqual(initialAttendees, attendees)) {
            navigateBackAfterSave();
            return;
        }
        // Only saving an existing expense is slow. For a new expense this just updates the draft.
        runWithLoading(
            () => {
                updateAttendees(attendees);
                navigateBackAfterSave();
            },
            isEditing ? startWithLoading : undefined,
        );
    };

    const navigateBack = () => {
        Navigation.goBack(backPathRef.current);
    };

    return (
        <StepScreenWrapper
            headerTitle={translate('iou.attendees')}
            onBackButtonPress={navigateBack}
            shouldShowWrapper
            testID="DynamicIOURequestStepAttendees"
        >
            <MoneyRequestAttendeeSelector
                onFinish={saveAttendees}
                onAttendeesAdded={(v) => setAttendees(v)}
                attendees={attendees}
                iouType={iouType}
                isLoading={isLoading}
            />
        </StepScreenWrapper>
    );
}

export default withWritableReportOrNotFound(DynamicIOURequestStepAttendees);
