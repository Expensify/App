import type {PolicyConnectionName} from '@src/types/onyx/Policy';

type ConnectToNetSuiteFlowProps = {
    policyID: string;
    shouldDisconnectIntegrationBeforeConnecting?: boolean;
    integrationToDisconnect?: PolicyConnectionName;
};

// eslint-disable-next-line hosted/prefer-default-export
export type {ConnectToNetSuiteFlowProps};
