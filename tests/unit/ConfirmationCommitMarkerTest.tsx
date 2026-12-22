import {render} from '@testing-library/react-native';

import ConfirmationCommitMarker from '@pages/iou/request/step/confirmation/ConfirmationCommitMarker';

import type {RefObject} from 'react';

import React, {useLayoutEffect} from 'react';

type SiblingProps = {
    layoutEffectTimes: number[];
};

function SiblingWithLayoutEffect({layoutEffectTimes}: SiblingProps) {
    useLayoutEffect(() => {
        layoutEffectTimes.push(performance.now());
    }, [layoutEffectTimes]);
    return null;
}

describe('ConfirmationCommitMarker', () => {
    let clock = 0;

    beforeEach(() => {
        clock = 0;
        jest.spyOn(performance, 'now').mockImplementation(() => {
            clock += 1;
            return clock;
        });
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('records the commit after the layout effects of the siblings rendered before it', () => {
        // Given the marker rendered last, after a sibling whose layout effect does work during the commit
        const committedAtRef: RefObject<number | undefined> = {current: undefined};
        const layoutEffectTimes: number[] = [];

        // When the tree mounts
        render(
            <>
                <SiblingWithLayoutEffect layoutEffectTimes={layoutEffectTimes} />
                <ConfirmationCommitMarker committedAtRef={committedAtRef} />
            </>,
        );

        // Then the recorded commit time comes after the sibling's layout effect, so that work counts as render time
        expect(layoutEffectTimes).toHaveLength(1);
        expect(committedAtRef.current).toBeGreaterThan(layoutEffectTimes.at(0) ?? Infinity);
    });

    it('keeps the first commit time when the page re-renders', () => {
        // Given a mounted marker that already recorded the first commit
        const committedAtRef: RefObject<number | undefined> = {current: undefined};
        const {rerender} = render(<ConfirmationCommitMarker committedAtRef={committedAtRef} />);
        const firstCommit = committedAtRef.current;

        // When the page re-renders, as it does when Onyx data arrives after the mount
        rerender(<ConfirmationCommitMarker committedAtRef={committedAtRef} />);

        // Then the time stays the first commit's, because the mount span only measures the first render
        expect(firstCommit).toBeDefined();
        expect(committedAtRef.current).toBe(firstCommit);
    });
});
