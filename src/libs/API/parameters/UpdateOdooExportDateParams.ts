import type {OdooExport} from '@src/types/onyx/Policy';

type UpdateOdooExportDateParams = {
    policyID: string;
    value: OdooExport['exportDate'];
};

export default UpdateOdooExportDateParams;
