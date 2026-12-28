import {act, renderHook} from '@testing-library/react-native';

import useFlowDiscardChangesConfirmation from '@hooks/useFlowDiscardChangesConfirmation';
import usePrivatePersonalDetailsDiscardConfirmation from '@hooks/usePrivatePersonalDetailsDiscardConfirmation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useFlowDiscardChangesConfirmation', () => jest.fn(() => ({suppressDiscardPrompt: jest.fn()})));

function isDirty() {
    return jest.mocked(useFlowDiscardChangesConfirmation).mock.lastCall?.[0].getHasUnsavedChanges();
}

describe('usePrivatePersonalDetailsDiscardConfirmation', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(async () => {
        await Onyx.clear();
        jest.clearAllMocks();
        await Onyx.set(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {
            legalFirstName: 'Jane',
            legalLastName: 'Doe',
            addresses: [{street: 'Main St', state: 'California', country: CONST.COUNTRY.US, current: true}],
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('ignores equivalent state names and reverted private edits', async () => {
        // Given a partial draft equivalent to the saved fields
        await Onyx.set(ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM_DRAFT, {legalFirstName: 'Jane', state: 'CA'});
        renderHook(() => usePrivatePersonalDetailsDiscardConfirmation());
        await waitForBatchedUpdatesWithAct();
        // When compared with initialized normalized values
        const dirty = isDirty();
        // Then neither partial drafting nor normalization causes a warning
        expect(dirty).toBe(false);
    });

    it('protects private edits after failed verification until confirmed abandonment', async () => {
        // Given unsaved details handed off to verification
        await Onyx.set(ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM_DRAFT, {legalFirstName: 'Edited'});
        renderHook(() => usePrivatePersonalDetailsDiscardConfirmation());
        await waitForBatchedUpdatesWithAct();
        expect(isDirty()).toBe(true);
        // When submission starts and Onyx reports failure
        await act(async () => Onyx.merge(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {isLoading: true}));
        await act(async () => Onyx.merge(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {isLoading: false, errorFields: {personalDetails: {error: 'Failed'}}}));
        await waitForBatchedUpdatesWithAct();
        // Then no submission bypass or premature cleanup has erased the edit
        expect(isDirty()).toBe(true);
        await act(async () => jest.mocked(useFlowDiscardChangesConfirmation).mock.lastCall?.[0].onDiscard?.());
        await waitForBatchedUpdatesWithAct();
        expect(isDirty()).toBe(false);
    });

    it('clears the private details draft when the user leaves the flow', async () => {
        // Given a draft the user reverted, so leaving shows no prompt and Discard never runs
        await Onyx.set(ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM_DRAFT, {legalFirstName: 'Jane'});
        renderHook(() => usePrivatePersonalDetailsDiscardConfirmation());
        await waitForBatchedUpdatesWithAct();
        expect(isDirty()).toBe(false);
        // When the user leaves the flow
        await act(async () => jest.mocked(useFlowDiscardChangesConfirmation).mock.lastCall?.[0].onLeave?.());
        await waitForBatchedUpdatesWithAct();
        // Then the draft is gone, so a later visit or an Expensify Card flow starts from the saved details
        expect(await Onyx.get(ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM_DRAFT)).toBeUndefined();
    });
});
