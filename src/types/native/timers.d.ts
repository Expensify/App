// `setTimeout` returns a number on iOS and Android, and the App names that handle `NodeJS.Timeout`. The web program gets the
// name from `@types/node`, which the native program doesn't load, so it is declared here.
declare namespace NodeJS {
    type Timeout = number;
}
