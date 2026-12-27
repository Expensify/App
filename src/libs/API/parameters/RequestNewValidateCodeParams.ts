import type {ResendValidateCodeReasonParams} from './ResendValidateCodeParams';

type RequestNewValidateCodeParams = {
    email?: string;
    deviceInfo: string;
} & ResendValidateCodeReasonParams;

export default RequestNewValidateCodeParams;
