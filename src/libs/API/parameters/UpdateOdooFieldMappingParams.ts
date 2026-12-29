import type CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

type UpdateOdooFieldMappingParams = {
    policyID: string;

    /** ID of the Odoo analytic plan to map */
    fieldID: string;

    mapping: ValueOf<typeof CONST.ODOO_MAPPING_VALUE>;
};

export default UpdateOdooFieldMappingParams;
