/** Real-time status of the user's WhatsApp onboarding connection, updated by Auth over Pusher */
type WhatsAppConnectStatus = {
    /** Current connection state */
    status?: 'pending' | 'connected';

    /** Epoch seconds when the WhatsApp connection completed */
    connectedAt?: number;
};

export default WhatsAppConnectStatus;
