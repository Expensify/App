import type {CustomRNImageManipulatorResult} from '@libs/cropOrRotateImage/types';

type UpdateWorkspaceAvatarParams = {
    policyID: string;
    file: File | CustomRNImageManipulatorResult;
};

export default UpdateWorkspaceAvatarParams;
