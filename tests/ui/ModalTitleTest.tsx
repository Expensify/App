import {act, render, screen} from '@testing-library/react-native';

import BulkActionStatusModal from '@components/BulkActionStatusModal';
import ExportDownloadStatusModal from '@components/ExportDownloadStatusModal';
import FeatureTraining from '@components/FeatureTraining';
import FeatureTrainingModal from '@components/FeatureTrainingModal';
import BaseModal from '@components/Modal/BaseModal';
import ProactiveAppReviewModal from '@components/ProactiveAppReviewModal';
import RequireTwoFactorAuthenticationModal from '@components/RequireTwoFactorAuthenticationModal';
import TrialPaymentReminderModal from '@components/TrialPaymentReminderModal';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {ModalProps} from 'react-native';

import React from 'react';
import {Modal} from 'react-native';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));

jest.mock('@libs/Navigation/Navigation', () => ({
    isNavigationReady: () => Promise.resolve(),
    isTopmostRouteModalScreen: () => false,
    getActiveRouteWithoutParams: () => '',
}));

const noop = () => {};

describe('Modal title', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        await act(() => Onyx.clear());
    });

    it.each([
        [
            'ProactiveAppReviewModal',
            'proactiveAppReview.title',
            <ProactiveAppReviewModal
                key="review"
                isVisible
                onPositive={noop}
                onNegative={noop}
                onSkip={noop}
            />,
        ],
        [
            'RequireTwoFactorAuthenticationModal',
            'twoFactorAuth.pleaseEnableTwoFactorAuth',
            <RequireTwoFactorAuthenticationModal
                key="twoFactor"
                isVisible
                description=""
                onSubmit={noop}
            />,
        ],
        [
            'TrialPaymentReminderModal',
            'trialPaymentReminder.title',
            <TrialPaymentReminderModal
                key="trial"
                isVisible
                variant={CONST.TRIAL_REMINDER_VARIANT.NEAR_END}
                daysRemaining={2}
                onClose={noop}
                onAddPaymentCard={noop}
            />,
        ],
        [
            'FeatureTrainingModal',
            'Swipe to approve',
            <FeatureTrainingModal key="training">
                <FeatureTraining.Title>Swipe to approve</FeatureTraining.Title>
            </FeatureTrainingModal>,
        ],
        [
            'ExportDownloadStatusModal',
            'exportDownload.preparingTitle',
            <ExportDownloadStatusModal
                key="export"
                exportID="1"
                isVisible
                onClose={noop}
            />,
        ],
        [
            'BulkActionStatusModal',
            'bulkAction.failedTitle',
            <BulkActionStatusModal
                key="bulk"
                bulkActionID="1"
                onClose={noop}
            />,
        ],
    ])('names %s after the title it shows', async (_name, title, modal) => {
        // Given an export that is running and a bulk action that failed, for the modals that show one
        await Onyx.merge(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}1`, {state: CONST.EXPORT_DOWNLOAD.STATE.PREPARING});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.BULK_ACTION}1`, {state: CONST.BULK_ACTION.STATE.FAILED});

        // When the modal opens
        render(modal);
        await waitForBatchedUpdatesWithAct();

        // Then it points at its title, so a screen reader says which dialog opened
        const {'aria-labelledby': titleID}: ModalProps = screen.UNSAFE_getByType(Modal).props;
        expect(titleID).toBeTruthy();
        expect(screen.getByRole('header', {name: title})).toHaveProp('nativeID', titleID);
    });

    it('uses the accessibility label of a modal that shows no title', async () => {
        // Given a modal without a title, like search
        // When it opens
        render(
            <BaseModal
                isVisible
                type={CONST.MODAL.MODAL_TYPE.CENTERED}
                accessibilityLabel="Search"
            >
                {null}
            </BaseModal>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the label is its name, and it doesn't point at a title that isn't there
        const modalProps: ModalProps = screen.UNSAFE_getByType(Modal).props;
        expect(modalProps.accessibilityLabel).toBe('Search');
        expect(modalProps['aria-labelledby']).toBeUndefined();
    });
});
