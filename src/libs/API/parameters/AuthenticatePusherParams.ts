type AuthenticatePusherParams = {
    // eslint-disable-next-line hosted/naming-convention
    socket_id: string;
    // eslint-disable-next-line hosted/naming-convention
    channel_name: string;
    shouldRetry: boolean;
    forceNetworkRequest: boolean;
};

export default AuthenticatePusherParams;
