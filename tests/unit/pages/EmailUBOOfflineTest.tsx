import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {getIsOffline, setHasRadio} from '@libs/NetworkState';

import EmailUBO from '@pages/ReimbursementAccount/USD/BeneficialOwnerInfo/subSteps/BeneficialOwnerDetailsFormSubSteps/EmailUBO';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type * as ReactNavigationNative from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../../utils/getOnyxValue';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigationNative>('@react-navigation/native'),
    useIsFocused: () => true,
    useNavigation: () => ({navigate: jest.fn(), addListener: jest.fn(), goBack: jest.fn(), isFocused: () => true}),
    useFocusEffect: jest.fn(),
    usePreventRemove: jest.fn(),
}));
jest.mock('@hooks/useIsFocusedRef', () => jest.fn(() => ({current: true})));
jest.mock('@hooks/usePressLoading', () =>
    jest.fn(({isLoading = false}: {isLoading?: boolean} = {}) => ({
        isLoading,
        startWithLoading: (callback: () => void) => callback(),
    })),
);
jest.mock('@src/utils/keyboard', () => ({
    dismiss: jest.fn(() => Promise.resolve()),
    dismissKeyboardAndExecute: jest.fn((callback: () => void) => callback()),
}));

const OWNER_ID = 'owner-id';
const {PREFIX, EMAIL, FIRST_NAME} = CONST.BANK_ACCOUNT.BENEFICIAL_OWNER_INFO_STEP.BENEFICIAL_OWNER_DATA;
const EMAIL_KEY = `${PREFIX}_${OWNER_ID}_${EMAIL}` as const;
const FIRST_NAME_KEY = `${PREFIX}_${OWNER_ID}_${FIRST_NAME}` as const;
const DRAFT_KEY = ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM_DRAFT;

function renderEmailStep(isEditing: boolean, onNext: jest.Mock) {
    return render(
        <OnyxListItemProvider>
            <LocaleContextProvider>
                <EmailUBO
                    beneficialOwnerBeingModifiedID={OWNER_ID}
                    isEditing={isEditing}
                    onNext={onNext}
                    onMove={jest.fn()}
                />
            </LocaleContextProvider>
        </OnyxListItemProvider>,
    );
}

describe('Beneficial owner email step offline', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.clear();
            setHasRadio(false);
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await act(async () => {
            setHasRadio(true);
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    it('saves a new owner email and advances while offline', async () => {
        // Given a new owner entering their email without a connection
        const onNext = jest.fn();
        renderEmailStep(false, onNext);
        await waitForBatchedUpdatesWithAct();
        expect(getIsOffline()).toBe(true);

        // When the owner enters a valid email and presses Next
        fireEvent.changeText(screen.getByLabelText('Email'), 'owner@example.com');
        await waitForBatchedUpdatesWithAct();
        const nextButton = screen.getByRole('button', {name: 'Next'});
        expect(nextButton).toBeEnabled();
        fireEvent.press(nextButton);

        // Then the draft is saved locally and the next step opens without a connection
        await waitFor(() => expect(onNext).toHaveBeenCalledTimes(1));
        expect((await getOnyxValue(DRAFT_KEY))?.[EMAIL_KEY]).toBe('owner@example.com');
    });

    it.each([undefined, 'old@example.com'])('saves an existing owner email only on confirmation while offline (saved email: %s)', async (savedEmail) => {
        // Given a saved owner with a missing or outdated email
        await act(async () => {
            await Onyx.set(DRAFT_KEY, {[FIRST_NAME_KEY]: 'Alex', ...(savedEmail ? {[EMAIL_KEY]: savedEmail} : {})});
        });
        const onNext = jest.fn();
        renderEmailStep(true, onNext);
        await waitForBatchedUpdatesWithAct();
        expect(getIsOffline()).toBe(true);

        // When the email is changed and confirmed
        fireEvent.changeText(screen.getByLabelText('Email'), ' corrected@example.com ');
        await waitForBatchedUpdatesWithAct();
        expect((await getOnyxValue(DRAFT_KEY))?.[EMAIL_KEY]).toBe(savedEmail);
        const confirmButton = screen.getByRole('button', {name: 'Confirm'});
        expect(confirmButton).toBeEnabled();
        fireEvent.press(confirmButton);

        // Then the corrected email is saved without replacing the owner's other details
        await waitFor(() => expect(onNext).toHaveBeenCalledWith({[EMAIL_KEY]: 'corrected@example.com'}));
        await waitFor(async () => expect((await getOnyxValue(DRAFT_KEY))?.[EMAIL_KEY]).toBe('corrected@example.com'));
        expect((await getOnyxValue(DRAFT_KEY))?.[FIRST_NAME_KEY]).toBe('Alex');
    });

    it('keeps invalid emails on the step while offline', async () => {
        // Given an owner entering an invalid email without a connection
        const onNext = jest.fn();
        renderEmailStep(false, onNext);
        await waitForBatchedUpdatesWithAct();

        // When they try to continue
        fireEvent.changeText(screen.getByLabelText('Email'), 'invalid');
        fireEvent.press(screen.getByRole('button', {name: 'Next'}));
        await waitForBatchedUpdatesWithAct();

        // Then validation prevents navigation even though the button works offline
        expect(onNext).not.toHaveBeenCalled();
        expect(await screen.findByText('Please enter a valid email address')).toBeOnTheScreen();
    });
});
