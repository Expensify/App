import type {PressEvent} from '@src/types/utils/PlatformTypes';

type ValidateSubmitShortcut = (isDisabled: boolean, isLoading: boolean, event?: PressEvent) => boolean;

export default ValidateSubmitShortcut;
