import {act, render} from '@testing-library/react-native';

import type {DecisionModalProps} from '@components/DecisionModal';
import HoldMenuModalWrapper from '@components/Modal/Global/HoldMenuModalWrapper';

import type useHoldMenuSubmit from '@hooks/useHoldMenuSubmit';

import type * as ModalActions from '@libs/actions/Modal';
import {onModalDidClose} from '@libs/actions/Modal';

import CONST from '@src/CONST';

import type React from 'react';

let mockDecisionModalProps: DecisionModalProps | undefined;
let mockHoldMenuSubmitParams: Parameters<typeof useHoldMenuSubmit>[0] | undefined;
const mockOnSubmit = jest.fn();

// Registers its onClose while visible, like BaseModal does, so the modal can be closed through the Modal actions
jest.mock('@components/DecisionModal', () => {
    const {useEffect} = jest.requireActual<typeof React>('react');
    const {setCloseModal} = jest.requireActual<typeof ModalActions>('@libs/actions/Modal');
    return (props: DecisionModalProps) => {
        mockDecisionModalProps = props;
        useEffect(() => (props.isVisible && props.onClose ? setCloseModal(props.onClose) : undefined), [props.isVisible, props.onClose]);
        return null;
    };
});

jest.mock('@hooks/useHoldMenuSubmit', () => ({
    __esModule: true,
    default: (params: Parameters<typeof useHoldMenuSubmit>[0]) => {
        mockHoldMenuSubmitParams = params;
        return {onSubmit: mockOnSubmit, isApprove: true};
    },
}));

/** Finishes hiding the modal the way BaseModal does: its onModalHide, then the Modal actions' onModalDidClose */
function finishHidingModal() {
    mockDecisionModalProps?.onModalHide?.();
    onModalDidClose();
}

jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: () => [undefined],
}));

function renderWrapper(overrides: {nonHeldAmount?: string; hasNonHeldExpenses?: boolean}, closeModal = jest.fn()) {
    return render(
        <HoldMenuModalWrapper
            closeModal={closeModal}
            resolveModal={jest.fn()}
            reportID="1"
            chatReportID="2"
            requestType={CONST.IOU.REPORT_ACTION_TYPE.APPROVE}
            fullAmount="$100.00"
            transactionCount={2}
            {...overrides}
        />,
    );
}

describe('HoldMenuModalWrapper', () => {
    beforeEach(() => {
        mockDecisionModalProps = undefined;
        mockHoldMenuSubmitParams = undefined;
        // Like the real hook, submitting starts hiding the menu right away
        mockOnSubmit.mockReset().mockImplementation(() => mockHoldMenuSubmitParams?.onClose());
    });

    it('offers the partial option when a valid non-held amount is supplied', () => {
        // Given a report whose non-held expenses add up to a meaningful amount
        // When the hold menu is rendered
        renderWrapper({nonHeldAmount: '$40.00', hasNonHeldExpenses: true});

        // Then the partial option offers that amount
        expect(mockDecisionModalProps?.firstOptionText).toContain('$40.00');
    });

    it('omits the partial option when the non-held amount is not meaningful, even though non-held expenses exist', () => {
        // Given a report with non-held expenses whose amounts net out, so the caller sends no amount
        // See https://github.com/Expensify/App/issues/100639
        // When the hold menu is rendered
        renderWrapper({nonHeldAmount: undefined, hasNonHeldExpenses: true});

        // Then the partial option is not offered, rather than offering a zero amount
        expect(mockDecisionModalProps?.firstOptionText).toBeUndefined();
    });

    it('omits the partial option when every expense is on hold', () => {
        // Given a report where every expense is on hold
        // When the hold menu is rendered
        renderWrapper({nonHeldAmount: undefined, hasNonHeldExpenses: false});

        // Then there is nothing to approve partially
        expect(mockDecisionModalProps?.firstOptionText).toBeUndefined();
    });

    it('still shows the full amount option in every case', () => {
        // Given a report with no meaningful non-held amount
        // When the hold menu is rendered
        renderWrapper({nonHeldAmount: undefined, hasNonHeldExpenses: true});

        // Then the full amount option is always available
        expect(mockDecisionModalProps?.secondOptionText).toContain('$100.00');
    });

    it('hands the choice over at the press, and lets it run only after the modal has hidden and left the modal stack', async () => {
        // Given an open hold menu, where paying can open the Wise quote modal, which must not stack on top of it
        const closeModal = jest.fn();
        const runChosenOption = jest.fn();
        mockOnSubmit.mockImplementation(async () => {
            await mockHoldMenuSubmitParams?.onClose();
            runChosenOption();
        });
        renderWrapper({nonHeldAmount: '$40.00', hasNonHeldExpenses: true}, closeModal);

        // When the admin picks the partial option
        await act(async () => {
            mockDecisionModalProps?.onFirstOptionSubmit?.();
        });

        // Then the choice reaches the submit hook from the press, since on web the modal hides from inside an effect, where Onyx reads aren't allowed
        expect(mockOnSubmit).toHaveBeenCalledWith(false);
        // And the modal starts hiding, but the chosen option doesn't run yet
        expect(mockDecisionModalProps?.isVisible).toBe(false);
        expect(runChosenOption).not.toHaveBeenCalled();

        // When the modal has hidden
        await act(async () => finishHidingModal());

        // Then it leaves the modal stack first and runs the chosen option after
        expect(closeModal).toHaveBeenCalledWith({action: 'CLOSE'});
        expect(runChosenOption).toHaveBeenCalledTimes(1);
        expect(closeModal.mock.invocationCallOrder.at(0)).toBeLessThan(runChosenOption.mock.invocationCallOrder.at(0) ?? 0);
    });

    it('runs only the first choice when an option is pressed again while the modal hides', async () => {
        // Given an open hold menu, where a choice runs once the menu has hidden
        const runChosenOption = jest.fn();
        mockOnSubmit.mockImplementation(async (full: boolean) => {
            await mockHoldMenuSubmitParams?.onClose();
            runChosenOption(full);
        });
        renderWrapper({nonHeldAmount: '$40.00', hasNonHeldExpenses: true});

        // When the admin picks the partial option, then the full one before React re-renders the hiding modal
        await act(async () => {
            mockDecisionModalProps?.onFirstOptionSubmit?.();
            mockDecisionModalProps?.onSecondOptionSubmit?.();
        });
        await act(async () => finishHidingModal());

        // Then only the first choice runs, so the report isn't paid or approved twice
        expect(mockOnSubmit).toHaveBeenCalledTimes(1);
        expect(runChosenOption).toHaveBeenCalledTimes(1);
        expect(runChosenOption).toHaveBeenCalledWith(false);
    });

    it('runs nothing when the modal is dismissed without a choice', () => {
        // Given an open hold menu
        const closeModal = jest.fn();
        renderWrapper({nonHeldAmount: '$40.00', hasNonHeldExpenses: true}, closeModal);

        // When the admin dismisses it and it hides
        act(() => mockDecisionModalProps?.onClose?.());
        act(() => finishHidingModal());

        // Then it leaves the modal stack without paying or approving
        expect(closeModal).toHaveBeenCalledWith({action: 'CLOSE'});
        expect(mockOnSubmit).not.toHaveBeenCalled();
    });
});
