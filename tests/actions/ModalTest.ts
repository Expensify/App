import {setModalComponentHidden, setModalScreenVisibility, setModalVisibility} from '@libs/actions/Modal';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

describe('actions/Modal', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('reports a modal component as both a visible modal and a visible modal component', async () => {
        // Given no visible modal

        // When a modal component becomes visible
        setModalVisibility(true, CONST.MODAL.MODAL_TYPE.POPOVER);
        await waitForBatchedUpdates();

        // Then both flags are set, so that a screen going to the background knows it may have to close the modal
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_MODAL)).toEqual(
            expect.objectContaining({
                isVisible: true,
                isModalComponentVisible: true,
                type: CONST.MODAL.MODAL_TYPE.POPOVER,
            }),
        );
    });

    it('reports a focused RHP screen as a visible modal but not as a modal component', async () => {
        // Given no visible modal

        // When an RHP screen gets focus
        setModalScreenVisibility(true);
        await waitForBatchedUpdates();

        // Then the modal is visible for the rest of the app, but no modal component is, because the RHP is a route that no other screen has to close
        const modal = await getOnyxValue(ONYXKEYS.RAM_ONLY_MODAL);
        expect(modal).toEqual(
            expect.objectContaining({
                isVisible: true,
                type: CONST.MODAL.MODAL_TYPE.RIGHT_DOCKED,
            }),
        );
        expect(modal?.isModalComponentVisible).toBeFalsy();
    });

    it('keeps a modal component visible when the RHP screen under it loses focus', async () => {
        // Given a popover that is open over a focused RHP screen
        setModalScreenVisibility(true);
        setModalVisibility(true, CONST.MODAL.MODAL_TYPE.POPOVER);
        await waitForBatchedUpdates();

        // When the RHP screen loses focus before the popover has closed
        setModalScreenVisibility(false);
        await waitForBatchedUpdates();

        // Then the popover is still reported, because only the modal components decide when the last of them is gone
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_MODAL)).toEqual(
            expect.objectContaining({
                isVisible: false,
                isModalComponentVisible: true,
            }),
        );
    });

    it('hides the modal component but keeps the modal visible when the last one closes over a focused RHP', async () => {
        // Given a popover that is open over a focused RHP screen
        setModalScreenVisibility(true);
        setModalVisibility(true, CONST.MODAL.MODAL_TYPE.POPOVER);
        await waitForBatchedUpdates();

        // When the popover closes and the RHP screen stays focused
        setModalComponentHidden();
        await waitForBatchedUpdates();

        // Then the RHP still counts as a visible modal, but the flag doesn't stay set and stop background tabs from freezing
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_MODAL)).toEqual(
            expect.objectContaining({
                isVisible: true,
                isModalComponentVisible: false,
            }),
        );
    });
});
