import type IndicatorStatus from '@src/types/utils/IndicatorStatus';

type IndicatorTestCase = {
    name: string;
    indicatorColor: string;
    status: IndicatorStatus | undefined;
    indicatorPolicyID?: string;
};

// eslint-disable-next-line hosted/prefer-default-export
export type {IndicatorTestCase};
