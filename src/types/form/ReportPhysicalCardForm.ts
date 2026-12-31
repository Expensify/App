import type Form from './Form';

type ReportPhysicalCardForm = Form & {
    cardTerminatedWithoutReplacement?: boolean;
};

// eslint-disable-next-line hosted/prefer-default-export
export type {ReportPhysicalCardForm};
