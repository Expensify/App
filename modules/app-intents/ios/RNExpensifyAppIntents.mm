// The TurboModule that hands the App Intents queue to JavaScript. The interface is declared here
// rather than in a header: a public header would end up in the pod's umbrella header, and the C++ codegen headers it
// needs would break the Swift code that imports this pod.

#import <React/RCTBridgeModule.h>
#import <React/RCTInvalidating.h>
#import <RNExpensifyAppIntentsSpec/RNExpensifyAppIntentsSpec.h>

#if __has_include(<ExpensifyAppIntents/ExpensifyAppIntents-Swift.h>)
#import <ExpensifyAppIntents/ExpensifyAppIntents-Swift.h>
#else
#import "ExpensifyAppIntents-Swift.h"
#endif

@interface RNExpensifyAppIntents : NativeExpensifyAppIntentsSpecBase <NativeExpensifyAppIntentsSpec, RCTInvalidating>
@end

@implementation RNExpensifyAppIntents {
    EXPAppIntentsSubscription *_subscription;
}

RCT_EXPORT_MODULE(ExpensifyAppIntents)

- (instancetype)init
{
    if (self = [super init]) {
        __weak RNExpensifyAppIntents *weakSelf = self;
        _subscription = [EXPAppIntentsBridge subscribe:^(NSDictionary<NSString *, id> *invocation) {
            [weakSelf emitOnInvocation:invocation];
        }];
    }
    return self;
}

// NewDot is torn down whenever the user goes back to Expensify Classic, and this instance goes with it
- (void)invalidate
{
    [_subscription invalidate];
}

- (void)dealloc
{
    [_subscription invalidate];
}

// JavaScript gets every invocation as an event, the queued ones too, so it never runs one from anywhere but a listener
- (void)emitPendingInvocations
{
    __weak RNExpensifyAppIntents *weakSelf = self;
    [EXPAppIntentsBridge pendingInvocations:^(NSArray<NSDictionary<NSString *, id> *> *invocations) {
        for (NSDictionary<NSString *, id> *invocation in invocations) {
            [weakSelf emitOnInvocation:invocation];
        }
    }];
}

- (void)removePendingInvocation:(NSString *)invocationID
                        resolve:(RCTPromiseResolveBlock)resolve
                         reject:(RCTPromiseRejectBlock)reject
{
    [EXPAppIntentsBridge removePendingInvocation:invocationID completion:^(NSString *_Nullable errorMessage) {
        if (errorMessage) {
            reject(@"APP_INTENTS_QUEUE_ERROR", errorMessage, nil);
            return;
        }
        resolve(nil);
    }];
}

- (void)clearAll
{
    [EXPAppIntentsBridge clearAll];
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
    return std::make_shared<facebook::react::NativeExpensifyAppIntentsSpecJSI>(params);
}

@end
