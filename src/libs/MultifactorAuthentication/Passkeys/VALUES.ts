/**
 * Constants specific to passkey/WebAuthn authentication.
 */
import MARQETA_VALUES from '@libs/MultifactorAuthentication/shared/MarqetaValues';

const RELYING_PARTY_NAME = 'Expensify';

const PASSKEY_VALUES = {
    RELYING_PARTY_NAME,
} as const;

/**
 * Passkey authentication type metadata.
 */
const PASSKEY_AUTH_TYPE = {
    NAME: 'Passkey',
    MARQETA_VALUE: MARQETA_VALUES.AUTHENTICATION_METHOD.OTHER,
} as const;

export default PASSKEY_VALUES;
export {PASSKEY_AUTH_TYPE};
