import type ChildrenProps from '@src/types/utils/ChildrenProps';

import type {ReportKeyboardAvoidingViewProps, ReportScreenWrapperProps} from './types';

const reportScreenWrapperProps: ReportScreenWrapperProps = {};

function ReportKeyboardAvoidingView({children}: ReportKeyboardAvoidingViewProps) {
    return children;
}

function ReportStationaryOverlay({children}: ChildrenProps) {
    return children;
}

export default ReportKeyboardAvoidingView;
export {ReportStationaryOverlay, reportScreenWrapperProps};
