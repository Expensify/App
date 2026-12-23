import {act, renderHook} from '@testing-library/react-native';

import {AUTO_CAPTURE_PHASE} from '@pages/iou/request/step/IOURequestStepScan/documentDetection/autoCaptureGate';
import type {AutoCapturePhase} from '@pages/iou/request/step/IOURequestStepScan/documentDetection/autoCaptureGate';
import useAutoCapture, {useAutoCaptureGate} from '@pages/iou/request/step/IOURequestStepScan/documentDetection/useAutoCapture';

import type {RefObject} from 'react';
import type {CameraRef} from 'react-native-vision-camera';

const ARM_DELAY_MS = 500;

type HookProps = {
    canAutoCapture: boolean;
    canFocus: boolean;
    msSinceFocusTap: number;
};

function renderAutoCapture(initialProps: Partial<HookProps> = {}) {
    const focusTo = jest.fn(() => Promise.resolve());
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the hook only calls focusTo, so a partial camera is enough
    const cameraRef = {current: {focusTo}} as unknown as RefObject<CameraRef | null>;
    const onAutoCapture = jest.fn();
    const waitForFocusTap = jest.fn(() => Promise.resolve());
    const rendered = renderHook(
        ({canAutoCapture, canFocus, msSinceFocusTap}: HookProps) => {
            const {gate, updateGate} = useAutoCaptureGate();
            const {isPending, isStretchUsed} = useAutoCapture({gate, cameraRef, canAutoCapture, canFocus, getMsSinceFocusTap: () => msSinceFocusTap, waitForFocusTap, onAutoCapture});
            return {isPending, isStretchUsed, updateGate};
        },
        {initialProps: {canAutoCapture: true, canFocus: true, msSinceFocusTap: Infinity, ...initialProps}},
    );
    const reportGate = async (phase: AutoCapturePhase, centre = {x: 100, y: 200}) => {
        await act(async () => {
            rendered.result.current.updateGate(phase, centre.x, centre.y);
            await Promise.resolve();
        });
    };
    const passArmDelay = async () => {
        await act(async () => {
            jest.advanceTimersByTime(ARM_DELAY_MS);
            await Promise.resolve();
        });
    };
    return {...rendered, focusTo, waitForFocusTap, onAutoCapture, reportGate, passArmDelay};
}

describe('useAutoCapture', () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('does not fire in the first 500 ms after it may capture', async () => {
        // Given a receipt that is already steady when receipt enhancements turn on
        const {reportGate, onAutoCapture, result} = renderAutoCapture();
        await reportGate(AUTO_CAPTURE_PHASE.PENDING);
        await reportGate(AUTO_CAPTURE_PHASE.READY);

        // When less than 500 ms have passed
        await act(async () => {
            jest.advanceTimersByTime(ARM_DELAY_MS - 1);
            await Promise.resolve();
        });

        // Then nothing is pending or taken, so switching modes with the phone on a receipt doesn't take a surprise photo
        expect(result.current.isPending).toBe(false);
        expect(onAutoCapture).not.toHaveBeenCalled();
    });

    it('focuses on the receipt and fires once it is ready and focused', async () => {
        // Given an armed auto-capture
        const {reportGate, passArmDelay, focusTo, onAutoCapture, result} = renderAutoCapture();
        await passArmDelay();

        // When the receipt settles, then holds still long enough
        await reportGate(AUTO_CAPTURE_PHASE.PENDING);
        const isPendingWhileHolding = result.current.isPending;
        await reportGate(AUTO_CAPTURE_PHASE.READY);

        // Then the pending state shows while holding, the camera focuses on the receipt's centre, and one photo is taken
        expect(isPendingWhileHolding).toBe(true);
        expect(focusTo).toHaveBeenCalledWith({x: 100, y: 200}, expect.objectContaining({modes: ['AF']}));
        expect(onAutoCapture).toHaveBeenCalledTimes(1);
    });

    it('fires only once for one steady stretch', async () => {
        // Given an auto-capture that fired while the capture failed and the camera became ready again
        const {reportGate, passArmDelay, onAutoCapture, result} = renderAutoCapture();
        await passArmDelay();
        await reportGate(AUTO_CAPTURE_PHASE.PENDING);
        await reportGate(AUTO_CAPTURE_PHASE.READY);

        // When the same receipt keeps reporting ready
        await reportGate(AUTO_CAPTURE_PHASE.READY);

        // Then no second photo is taken until the receipt moves or leaves
        expect(onAutoCapture).toHaveBeenCalledTimes(1);
        expect(result.current.isPending).toBe(false);
    });

    it('marks a stretch that fired as used until the receipt moves', async () => {
        // Given an auto-capture that fired while the camera stayed on the receipt
        const {reportGate, passArmDelay, result} = renderAutoCapture();
        await passArmDelay();
        await reportGate(AUTO_CAPTURE_PHASE.PENDING);
        await reportGate(AUTO_CAPTURE_PHASE.READY);
        const isUsedAfterFiring = result.current.isStretchUsed;

        // When the receipt moves, which ends the stretch
        await reportGate(AUTO_CAPTURE_PHASE.IDLE);

        // Then the stretch counts as used only while the receipt stays put, so the camera screen stops asking the user to hold
        // steady for a photo that can't come, and asks again once a new stretch can fire
        expect(isUsedAfterFiring).toBe(true);
        expect(result.current.isStretchUsed).toBe(false);
    });

    it('does not mark a stretch as used before it fires', async () => {
        // Given an armed auto-capture
        const {reportGate, passArmDelay, result} = renderAutoCapture();
        await passArmDelay();

        // When the receipt settles but has not held still long enough
        await reportGate(AUTO_CAPTURE_PHASE.PENDING);

        // Then the stretch can still fire, so the hold-steady hint stays
        expect(result.current.isStretchUsed).toBe(false);
    });

    it('fires again for a new steady stretch', async () => {
        // Given an auto-capture that fired, after which the receipt was lost
        const {reportGate, passArmDelay, onAutoCapture} = renderAutoCapture();
        await passArmDelay();
        await reportGate(AUTO_CAPTURE_PHASE.PENDING);
        await reportGate(AUTO_CAPTURE_PHASE.READY);
        await reportGate(AUTO_CAPTURE_PHASE.IDLE);

        // When a receipt settles and holds still again
        await reportGate(AUTO_CAPTURE_PHASE.PENDING);
        await reportGate(AUTO_CAPTURE_PHASE.READY);

        // Then it re-arms, as after a failed capture or going back from the captured receipt
        expect(onAutoCapture).toHaveBeenCalledTimes(2);
    });

    it('refocuses where the receipt moved to and waits for that focus', async () => {
        // Given a pending capture whose first focus has finished
        const {reportGate, passArmDelay, focusTo, onAutoCapture, result} = renderAutoCapture();
        await passArmDelay();
        await reportGate(AUTO_CAPTURE_PHASE.PENDING);
        let finishSecondFocus = () => {};
        focusTo.mockImplementationOnce(
            () =>
                new Promise<void>((resolve) => {
                    finishSecondFocus = resolve;
                }),
        );

        // When the receipt moves past the tolerance, so a new stretch starts at its new place, and then holds still
        await reportGate(AUTO_CAPTURE_PHASE.PENDING, {x: 150, y: 260});
        await reportGate(AUTO_CAPTURE_PHASE.READY);

        // Then the camera focuses on the new place, and the photo waits for that focus instead of using the old one
        expect(focusTo).toHaveBeenLastCalledWith({x: 150, y: 260}, expect.objectContaining({modes: ['AF']}));
        expect(onAutoCapture).not.toHaveBeenCalled();
        expect(result.current.isPending).toBe(true);

        // When the new focus finishes
        await act(async () => {
            finishSecondFocus();
            await Promise.resolve();
        });

        // Then one photo is taken
        expect(onAutoCapture).toHaveBeenCalledTimes(1);
    });

    it('clears the pending state when the receipt is lost', async () => {
        // Given a pending capture
        const {reportGate, passArmDelay, onAutoCapture, result} = renderAutoCapture();
        await passArmDelay();
        await reportGate(AUTO_CAPTURE_PHASE.PENDING);

        // When a condition drops out before the hold time ends
        await reportGate(AUTO_CAPTURE_PHASE.IDLE);

        // Then the pending state clears and nothing is taken
        expect(result.current.isPending).toBe(false);
        expect(onAutoCapture).not.toHaveBeenCalled();
    });

    it('keeps the focus the user just tapped', async () => {
        // Given a user who tapped to focus a moment ago
        const {reportGate, passArmDelay, focusTo, onAutoCapture} = renderAutoCapture({msSinceFocusTap: 100});
        await passArmDelay();

        // When the receipt settles and holds still
        await reportGate(AUTO_CAPTURE_PHASE.PENDING);
        await reportGate(AUTO_CAPTURE_PHASE.READY);

        // Then auto-capture doesn't move the focus, and still fires
        expect(focusTo).not.toHaveBeenCalled();
        expect(onAutoCapture).toHaveBeenCalledTimes(1);
    });

    it('waits for a focus tap to land before firing', async () => {
        // Given a user who tapped to focus a moment ago, with the lens still moving to that point
        const {reportGate, passArmDelay, waitForFocusTap, onAutoCapture} = renderAutoCapture({msSinceFocusTap: 100});
        let finishTapFocus = () => {};
        waitForFocusTap.mockImplementationOnce(
            () =>
                new Promise<void>((resolve) => {
                    finishTapFocus = resolve;
                }),
        );
        await passArmDelay();

        // When the receipt settles and holds still before the tap's focus finishes
        await reportGate(AUTO_CAPTURE_PHASE.PENDING);
        await reportGate(AUTO_CAPTURE_PHASE.READY);

        // Then the photo waits, so it isn't taken while the lens is still moving
        expect(onAutoCapture).not.toHaveBeenCalled();

        // When the tap's focus finishes
        await act(async () => {
            finishTapFocus();
            await Promise.resolve();
        });

        // Then one photo is taken
        expect(onAutoCapture).toHaveBeenCalledTimes(1);
    });

    it('waits for a slow focus tap even after the grace period', async () => {
        // Given a tap from more than 2 s ago whose focus is still running, as on a slow lens
        const {reportGate, passArmDelay, waitForFocusTap, onAutoCapture} = renderAutoCapture({msSinceFocusTap: 2200});
        let finishTapFocus = () => {};
        waitForFocusTap.mockImplementationOnce(
            () =>
                new Promise<void>((resolve) => {
                    finishTapFocus = resolve;
                }),
        );
        await passArmDelay();

        // When the receipt holds still before that focus finishes
        await reportGate(AUTO_CAPTURE_PHASE.PENDING);
        await reportGate(AUTO_CAPTURE_PHASE.READY);

        // Then the photo still waits, because the tap's age says nothing about whether the lens has landed
        expect(onAutoCapture).not.toHaveBeenCalled();

        // When the focus finishes
        await act(async () => {
            finishTapFocus();
            await Promise.resolve();
        });

        // Then one photo is taken
        expect(onAutoCapture).toHaveBeenCalledTimes(1);
    });

    it('fires when its focus request fails or a focus tap replaces it', async () => {
        // Given an armed auto-capture on a camera whose focus request is rejected
        const {reportGate, passArmDelay, focusTo, onAutoCapture} = renderAutoCapture();
        focusTo.mockImplementationOnce(() => Promise.reject(new Error('Cancelled by another startFocusAndMetering()')));
        await passArmDelay();

        // When the receipt settles and holds still
        await reportGate(AUTO_CAPTURE_PHASE.PENDING);
        await reportGate(AUTO_CAPTURE_PHASE.READY);

        // Then the failed focus doesn't block the capture, as the camera keeps its current focus
        expect(onAutoCapture).toHaveBeenCalledTimes(1);
    });

    it('does not fire on a stretch reported before it was turned off', async () => {
        // Given a receipt that was steady and focused when the camera stopped, such as when the app went to the background
        const {reportGate, passArmDelay, onAutoCapture, rerender, result} = renderAutoCapture();
        await passArmDelay();
        await reportGate(AUTO_CAPTURE_PHASE.PENDING);
        rerender({canAutoCapture: false, canFocus: true, msSinceFocusTap: Infinity});
        await reportGate(AUTO_CAPTURE_PHASE.READY);

        // When the camera comes back and the wait passes, before any new frame is analyzed
        rerender({canAutoCapture: true, canFocus: true, msSinceFocusTap: Infinity});
        await passArmDelay();

        // Then nothing is pending or taken, since the camera may now point somewhere else
        expect(result.current.isPending).toBe(false);
        expect(onAutoCapture).not.toHaveBeenCalled();

        // When a receipt settles and holds still in the new frames
        await reportGate(AUTO_CAPTURE_PHASE.PENDING);
        await reportGate(AUTO_CAPTURE_PHASE.READY);

        // Then it fires for that new stretch
        expect(onAutoCapture).toHaveBeenCalledTimes(1);
    });

    it('does not fire on a stretch first reported while it was turned off', async () => {
        // Given an armed auto-capture that is turned off, as while a capture is processed
        const {reportGate, passArmDelay, onAutoCapture, rerender, result} = renderAutoCapture();
        await passArmDelay();
        rerender({canAutoCapture: false, canFocus: true, msSinceFocusTap: Infinity});

        // When a new receipt settles and holds still during that time, and auto-capture comes back after the wait
        await reportGate(AUTO_CAPTURE_PHASE.PENDING);
        await reportGate(AUTO_CAPTURE_PHASE.READY);
        rerender({canAutoCapture: true, canFocus: true, msSinceFocusTap: Infinity});
        await passArmDelay();

        // Then nothing is taken, since that receipt was seen before the user came back and may be gone by now
        expect(result.current.isPending).toBe(false);
        expect(onAutoCapture).not.toHaveBeenCalled();

        // When a receipt settles and holds still after auto-capture is back
        await reportGate(AUTO_CAPTURE_PHASE.PENDING);
        await reportGate(AUTO_CAPTURE_PHASE.READY);

        // Then it fires for that new stretch
        expect(onAutoCapture).toHaveBeenCalledTimes(1);
    });

    it('fires on a receipt that never moved once its stretch starts over', async () => {
        // Given a receipt that settled while a prompt covered the camera
        const {reportGate, passArmDelay, onAutoCapture, rerender} = renderAutoCapture();
        await passArmDelay();
        rerender({canAutoCapture: false, canFocus: true, msSinceFocusTap: Infinity});
        await reportGate(AUTO_CAPTURE_PHASE.PENDING);
        await reportGate(AUTO_CAPTURE_PHASE.READY);

        // When the prompt closes, the frame thread starts the stretch over, and the same receipt holds still again
        rerender({canAutoCapture: true, canFocus: true, msSinceFocusTap: Infinity});
        await reportGate(AUTO_CAPTURE_PHASE.IDLE);
        await passArmDelay();
        await reportGate(AUTO_CAPTURE_PHASE.PENDING);
        await reportGate(AUTO_CAPTURE_PHASE.READY);

        // Then it fires without the user having to move the receipt first
        expect(onAutoCapture).toHaveBeenCalledTimes(1);
    });

    it('fires when an earlier stretch focus finishes after the current one', async () => {
        // Given two focus requests the test finishes by hand, one for each steady stretch
        const {reportGate, passArmDelay, focusTo, onAutoCapture} = renderAutoCapture();
        const finishFocus: Array<() => void> = [];
        focusTo.mockImplementation(
            () =>
                new Promise<void>((resolve) => {
                    finishFocus.push(resolve);
                }),
        );
        await passArmDelay();

        // When the receipt settles, moves a little and settles again before the first focus finishes
        await reportGate(AUTO_CAPTURE_PHASE.PENDING, {x: 100, y: 200});
        await reportGate(AUTO_CAPTURE_PHASE.PENDING, {x: 120, y: 210});
        expect(focusTo).toHaveBeenCalledTimes(2);

        // And the newer focus finishes first, then the older one
        await act(async () => {
            finishFocus.at(1)?.();
            await Promise.resolve();
        });
        await act(async () => {
            finishFocus.at(0)?.();
            await Promise.resolve();
        });
        await reportGate(AUTO_CAPTURE_PHASE.READY, {x: 120, y: 210});

        // Then the late answer doesn't undo the current stretch's focus, and one photo is taken
        expect(onAutoCapture).toHaveBeenCalledTimes(1);
    });

    it('does nothing while it may not capture', async () => {
        // Given a camera that may not auto-capture, such as while a capture is being processed
        const {reportGate, passArmDelay, onAutoCapture, result} = renderAutoCapture({canAutoCapture: false});
        await passArmDelay();

        // When a receipt settles and holds still
        await reportGate(AUTO_CAPTURE_PHASE.PENDING);
        await reportGate(AUTO_CAPTURE_PHASE.READY);

        // Then nothing is pending or taken
        expect(result.current.isPending).toBe(false);
        expect(onAutoCapture).not.toHaveBeenCalled();
    });
});
