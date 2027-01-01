import type {FileObject} from '@src/types/utils/Attachment';

type AddCommentOrAttachmentParams = {
    reportID: string;
    reportActionID?: string;
    commentReportActionID?: string | null;
    reportComment?: string;
    attachmentID?: string;
    attachmentIDs?: string;
    file?: FileObject;
    [additionalFileKey: `file_${number}`]: FileObject;
    timezone?: string;
    clientCreatedTime?: string;
    isOldDotConciergeChat?: boolean;
    idempotencyKey?: string;
    pageHTML?: string;
    optimisticConciergeReportActionID?: string;
    optimisticConciergeCreated?: string;
    pregeneratedResponse?: string;
    sidePanelContext?: string;
    conciergeThreadReportID?: string;
    conciergeThreadCreatedReportActionID?: string;
    shouldReadNewAction?: boolean;
};

export default AddCommentOrAttachmentParams;
