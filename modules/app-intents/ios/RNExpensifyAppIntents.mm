// Declared here because a public header would pull C++ codegen headers into the Swift code that imports this pod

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

- (void)invalidate
{
    [_subscription invalidate];
}

- (void)dealloc
{
    [_subscription invalidate];
}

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
