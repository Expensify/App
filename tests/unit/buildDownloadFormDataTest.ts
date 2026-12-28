import {WRITE_COMMANDS} from '@libs/API/types';
import {getCommandURL} from '@libs/ApiUtils';
import buildDownloadFormData from '@libs/Network/buildDownloadFormData';

const JWT_AUTH_TOKEN = 'eyJhbGciOiJFUzI1NiJ9.eyJzdWIiOiIxIn0.c2Vzc2lvbg';

describe('buildDownloadFormData', () => {
    it('leaves a JWT authToken out of the body of a CSV export', () => {
        // Given the parameters of a members export for a session whose authToken is a JWT
        const parameters = {authToken: JWT_AUTH_TOKEN, policyID: '1', transactionIDList: ['2', '3']};

        // When the download body is built
        const formData = buildDownloadFormData(getCommandURL({command: WRITE_COMMANDS.EXPORT_MEMBERS_CSV}), parameters);

        // Then the token is left to the Authorization header, so it isn't sent twice, and the other parameters are kept
        expect(formData.has('authToken')).toBe(false);
        expect(formData.get('policyID')).toBe('1');
        expect(formData.get('transactionIDList')).toBe('2,3');
    });
});
