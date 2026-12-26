#import <ExpensifyBootSplash/RCTBootSplash.h>

#import <QuartzCore/QuartzCore.h>
#import <RNBootSplashSpec/RNBootSplashSpec.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTLog.h>
#import <React/RCTSurfaceHostingProxyRootView.h>
#import <React/RCTUtils.h>

typedef NS_ENUM(NSInteger, RCTBootSplashExit) {
  RCTBootSplashExitNone,
  RCTBootSplashExitCrossfade,
  RCTBootSplashExitShrinkLogo,
};

// Same durations as the old Reanimated exit.
static const NSTimeInterval kCrossfadeDuration = 0.25;
static const NSTimeInterval kBackgroundFadeOutDuration = 0.25;
static const NSTimeInterval kLogoShrinkDuration = 0.2;

// One frame at 60 Hz.
static const NSTimeInterval kMountCheckInterval = 1.0 / 60;
static const NSTimeInterval kAttachTimeout = 5;

static UIView *_rootView = nil;
static UIView *_loadingView = nil;
static BOOL _isHiding = NO;
static NSMutableArray<RCTPromiseResolveBlock> *_resolveQueue = [[NSMutableArray alloc] init];
static BOOL (^_shouldBlockHide)(void) = nil;

static BOOL shouldBlockHide(void) {
  return _shouldBlockHide != nil && _shouldBlockHide();
}

@interface RCTBootSplash () <NativeBootSplashSpec>
@end

@implementation RCTBootSplash

@synthesize viewRegistry_DEPRECATED = _viewRegistry_DEPRECATED;

RCT_EXPORT_MODULE();

- (dispatch_queue_t)methodQueue {
  return dispatch_get_main_queue();
}

+ (BOOL)requiresMainQueueSetup {
  return NO;
}

+ (void)setShouldBlockHide:(BOOL (^)(void))block {
  _shouldBlockHide = [block copy];
}

+ (BOOL)isInitialized {
  return _loadingView && _rootView;
}

+ (void)resolvePendingPromises {
  NSArray<RCTPromiseResolveBlock> *pending = [_resolveQueue copy];
  [_resolveQueue removeAllObjects];

  for (RCTPromiseResolveBlock resolve in pending) {
    resolve(nil);
  }
}

+ (void)removeLoadingView {
  [_loadingView removeFromSuperview];
  _loadingView = nil;
  _isHiding = NO;

  [self resolvePendingPromises];
}

+ (void)initWithStoryboard:(NSString * _Nonnull)storyboardName
                  rootView:(UIView * _Nullable)rootView {
  if (RCTRunningInAppExtension() || [self isInitialized] || rootView == nil) {
    return;
  }

  _rootView = rootView;

  UIStoryboard *storyboard = [UIStoryboard storyboardWithName:storyboardName bundle:nil];

  _loadingView = [[storyboard instantiateInitialViewController] view];
  _loadingView.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
  _loadingView.frame = _rootView.bounds;
  // The storyboard view lets touches through, which would reach the app rendered under the splash.
  _loadingView.userInteractionEnabled = YES;

  [_rootView addSubview:_loadingView];

  // A React Native root view would otherwise mount the surface above the splash.
  if ([_rootView isKindOfClass:[RCTSurfaceHostingProxyRootView class]]) {
    RCTSurfaceHostingProxyRootView *reactRootView = (RCTSurfaceHostingProxyRootView *)_rootView;
    [reactRootView disableActivityIndicatorAutoHide:YES];
    reactRootView.loadingView = _loadingView;
  }

  [[NSNotificationCenter defaultCenter] addObserver:self
                                           selector:@selector(onJavaScriptDidLoad)
                                               name:RCTJavaScriptDidLoadNotification
                                             object:nil];

  [[NSNotificationCenter defaultCenter] addObserver:self
                                           selector:@selector(onJavaScriptDidFailToLoad)
                                               name:RCTJavaScriptDidFailToLoadNotification
                                             object:nil];
}

+ (void)onJavaScriptDidLoad {
  [[NSNotificationCenter defaultCenter] removeObserver:self];
}

+ (void)onJavaScriptDidFailToLoad {
  [[NSNotificationCenter defaultCenter] removeObserver:self];

  if (!shouldBlockHide()) {
    [self hideWithExit:RCTBootSplashExitNone];
  }
}

+ (void)bringSubviewToFrontIfInitialized {
  if (![self isInitialized]) {
    return;
  }

  [_rootView bringSubviewToFront:_loadingView];
}

+ (void)hide:(BOOL)fade {
  [self hideWithExit:fade ? RCTBootSplashExitCrossfade : RCTBootSplashExitNone];
}

+ (void)hideWithExit:(RCTBootSplashExit)exit {
  if (shouldBlockHide() || RCTRunningInAppExtension() || _loadingView == nil) {
    return [self resolvePendingPromises];
  }

  // The running exit resolves every queued promise once it finishes.
  if (_isHiding) {
    return;
  }
  _isHiding = YES;

  switch (exit) {
    case RCTBootSplashExitNone:
      return [self removeLoadingView];

    case RCTBootSplashExitCrossfade:
      return [self crossfadeOut];

    case RCTBootSplashExitShrinkLogo:
      return [self shrinkLogoOut];
  }
}

+ (void)crossfadeOut {
  [UIView transitionWithView:_rootView
                    duration:kCrossfadeDuration
                     options:UIViewAnimationOptionTransitionCrossDissolve
                  animations:^{
    _loadingView.hidden = YES;
  }
                  completion:^(__unused BOOL finished) {
    [self removeLoadingView];
  }];
}

// Core Animation runs these in the render server, so a busy main thread (e.g. React mounting the first
// screen) cannot drop their frames.
+ (void)shrinkLogoOut {
  CALayer *backgroundLayer = _loadingView.layer;
  CALayer *logoLayer = _loadingView.subviews.firstObject.layer;

  [CATransaction begin];
  [CATransaction setCompletionBlock:^{
    [self removeLoadingView];
  }];

  CABasicAnimation *fadeOut = [CABasicAnimation animationWithKeyPath:@"opacity"];
  fadeOut.fromValue = @1;
  fadeOut.toValue = @0;
  fadeOut.duration = kBackgroundFadeOutDuration;
  // Reanimated `Easing.out(Easing.ease)`.
  fadeOut.timingFunction = [CAMediaTimingFunction functionWithControlPoints:0.0f :0.0f :0.58f :1.0f];
  backgroundLayer.opacity = 0;
  [backgroundLayer addAnimation:fadeOut forKey:@"bootSplashFadeOut"];

  CABasicAnimation *shrink = [CABasicAnimation animationWithKeyPath:@"transform.scale"];
  shrink.fromValue = @1;
  shrink.toValue = @0;
  shrink.duration = kLogoShrinkDuration;
  // Reanimated `Easing.back(2)`, 3t³ - 2t², which is exactly this cubic Bézier.
  shrink.timingFunction = [CAMediaTimingFunction functionWithControlPoints:1.0f / 3 :0.0f :2.0f / 3 :-2.0f / 3];
  logoLayer.transform = CATransform3DMakeScale(0, 0, 1);
  [logoLayer addAnimation:shrink forKey:@"bootSplashShrink"];

  [CATransaction commit];
}

- (void)hide:(NSNumber *)viewTag
     resolve:(RCTPromiseResolveBlock)resolve
      reject:(RCTPromiseRejectBlock)reject {
  if (shouldBlockHide()) {
    reject(@"JAILBREAK_DETECTED", @"BootSplash blocked on jailbroken device", nil);
    return;
  }

  [_resolveQueue addObject:resolve];

  if (viewTag == nil) {
    [RCTBootSplash hideWithExit:RCTBootSplashExitShrinkLogo];
    return;
  }
  [self hideOnceAttached:viewTag deadline:CACurrentMediaTime() + kAttachTimeout];
}

// React Native mounts a commit later than JS makes it, and the time between them depends on how busy the JS thread is.
// Checking on every frame starts the exit as soon as the view is there, without another call from JS.
// If the view never appears, the splash is hidden at the deadline, because it would block the app until a restart.
- (void)hideOnceAttached:(NSNumber *)viewTag deadline:(CFTimeInterval)deadline {
  BOOL isAttached = [_viewRegistry_DEPRECATED viewForReactTag:viewTag].window != nil;

  // Without a loading view, another hide call already removed the splash.
  if (isAttached || _loadingView == nil) {
    // react-native-screens attaches its screens in a main queue block queued by the same mount, so the exit has to be queued behind it.
    dispatch_async(dispatch_get_main_queue(), ^{
      [RCTBootSplash hideWithExit:RCTBootSplashExitShrinkLogo];
    });
    return;
  }

  if (CACurrentMediaTime() >= deadline) {
    RCTLogWarn(@"BootSplash: The first screen was not attached within %.0f s, hiding the splash anyway.", kAttachTimeout);
    [RCTBootSplash hideWithExit:RCTBootSplashExitShrinkLogo];
    return;
  }

  __weak RCTBootSplash *weakSelf = self;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(kMountCheckInterval * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
    if (weakSelf == nil) {
      // The React host is gone, so the view will never appear.
      [RCTBootSplash hideWithExit:RCTBootSplashExitNone];
      return;
    }
    [weakSelf hideOnceAttached:viewTag deadline:deadline];
  });
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params {
  return std::make_shared<facebook::react::NativeBootSplashSpecJSI>(params);
}

@end
