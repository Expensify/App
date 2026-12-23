import type {ScreenWrapperProps} from '@components/ScreenWrapper';

import type {ReactNode} from 'react';

type ReportKeyboardAvoidingViewProps = {
    reportID: string | undefined;
    children: ReactNode;
};

type ReportScreenWrapperProps = Pick<ScreenWrapperProps, 'shouldEnableKeyboardAvoidingView' | 'shouldShowOfflineIndicator'>;

export type {ReportKeyboardAvoidingViewProps, ReportScreenWrapperProps};
