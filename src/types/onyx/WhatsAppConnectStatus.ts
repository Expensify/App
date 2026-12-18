/** Real-time status of the user's WhatsApp onboarding connection, updated by Auth over Pusher */
type WhatsAppConnectStatus = {
    /** Current connection state */
    status?: 'pending' | 'connected';

    /** Epoch seconds when a pending connect code expires */
    expiresAt?: number;

    /** E.164 phone number connected via WhatsApp */
    phone?: string;

    /** Epoch seconds when the WhatsApp connection completed */
    connectedAt?: number;
};

export default WhatsAppConnectStatus;
