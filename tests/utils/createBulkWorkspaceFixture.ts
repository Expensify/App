/** Shared workspace data for bulk action regression tests and local benchmarks. */
import CONST from '@src/CONST';
import type {CustomUnit, PolicyReportField, Rate} from '@src/types/onyx/Policy';

import createRandomPolicy from './collections/policies';

function createBulkWorkspaceFixture(count: number) {
    const ids = Array.from({length: count}, (_, index) => `item-${index}`);
    const rates: Record<string, Rate> = Object.fromEntries(
        ids.map((id) => [
            id,
            {
                customUnitRateID: id,
                name: id,
                enabled: true,
                currency: 'USD',
                rate: 100,
                attributes: {taxRateExternalID: id, taxClaimablePercentage: 100},
            },
        ]),
    );
    const unit: CustomUnit = {
        customUnitID: 'distance',
        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
        enabled: true,
        rates,
    };
    const fieldList: Record<string, PolicyReportField> = Object.fromEntries(
        ids.map((id, index) => [
            id,
            {
                fieldID: id,
                name: id,
                defaultValue: '',
                orderWeight: index,
                type: 'text',
                deletable: true,
                target: 'expense',
                values: [],
                keys: [],
                externalIDs: [],
                disabledOptions: [],
                isTax: false,
            },
        ]),
    );
    const policy = {
        ...createRandomPolicy(0),
        customUnits: {distance: unit},
        fieldList,
        taxRates: {
            ...CONST.DEFAULT_TAX,
            foreignTaxDefault: ids[0],
            taxes: Object.fromEntries(ids.map((id) => [id, {name: id, value: '10%'}])),
        },
    };
    const perDiem: CustomUnit = {
        customUnitID: 'per-diem',
        name: 'Per Diem',
        enabled: true,
        rates: {
            destination: {
                customUnitRateID: 'destination',
                name: 'Destination',
                enabled: true,
                currency: 'USD',
                rate: 0,
                subRates: ids.map((id) => ({id, name: id, rate: 100})),
            },
        },
    };
    const selectedSubRates = ids.map((id) => ({
        rateID: 'destination',
        subRateID: id,
        destination: 'Destination',
        subRateName: id,
        currency: 'USD',
        rate: 100,
    }));
    return {ids, policy, unit, perDiem, selectedSubRates};
}

export default createBulkWorkspaceFixture;
