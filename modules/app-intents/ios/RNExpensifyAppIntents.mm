// The TurboModule that hands the App Intents queue and catalog store to JavaScript. The interface is declared here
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

- (void)getPendingInvocations:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
    [EXPAppIntentsBridge pendingInvocations:^(NSArray<NSDictionary<NSString *, id> *> *invocations) {
        resolve(invocations);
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

- (void)setEntityCatalog:(NSString *)kind
                entities:(NSArray *)entities
                 resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject
{
    [EXPAppIntentsBridge setEntityCatalogWithKind:kind entities:entities completion:^(NSString *_Nullable errorMessage) {
        if (errorMessage) {
            reject(@"APP_INTENTS_CATALOG_ERROR", errorMessage, nil);
            return;
        }
        resolve(nil);
    }];
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
    return std::make_shared<facebook::react::NativeExpensifyAppIntentsSpecJSI>(params);
}

@end
