// On iOS and Android `@fullstory/react-native` types the FullStory props. The web program never loads that package, so the
// props the App passes to `View` and `Text` are declared here.
import 'react-native';

declare module 'react-native' {
    // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- merges into react-native's `ViewProps` interface, which only an `interface` can do
    interface ViewProps {
        fsClass?: string;
        fsTagName?: string;
        dataElement?: string;
        dataSourceFile?: string;
        dataComponent?: string;
    }

    // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- merges into react-native's `TextProps` interface, which only an `interface` can do
    interface TextProps {
        fsClass?: string;
        fsTagName?: string;
    }
}
