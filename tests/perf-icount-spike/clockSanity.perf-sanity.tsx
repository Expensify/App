/**
 * Sanity check for the instruction clock: doubling the work must double what Reassure reports,
 * for measureFunction (measure-helpers clock) and measureRenders (React Profiler actualDuration).
 */
import React from 'react';
import {Text, View} from 'react-native';
import {measureFunction, measureRenders} from 'reassure';

function work(iterations: number) {
    let value = 0;
    for (let index = 0; index < iterations; index++) {
        value = (value * 31 + index) | 0;
    }
    return value;
}

function Rows({count}: {count: number}) {
    return (
        <View>
            {Array.from({length: count}, (_, index) => (
                <Text key={index}>{`row ${index} ${work(2000)}`}</Text>
            ))}
        </View>
    );
}

describe('icount clock sanity', () => {
    test('measureFunction 1x', async () => {
        await measureFunction(() => work(1_000_000));
    });
    test('measureFunction 2x', async () => {
        await measureFunction(() => work(2_000_000));
    });
    test('measureRenders 200 rows', async () => {
        await measureRenders(<Rows count={200} />);
    });
    test('measureRenders 400 rows', async () => {
        await measureRenders(<Rows count={400} />);
    });
});
