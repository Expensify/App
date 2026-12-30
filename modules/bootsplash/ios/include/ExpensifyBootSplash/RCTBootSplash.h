#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

@interface RCTBootSplash : NSObject

+ (void)initWithStoryboard:(NSString *)storyboardName
                  rootView:(nullable UIView *)rootView;
+ (void)hide:(BOOL)fade;
+ (void)bringSubviewToFrontIfInitialized;

/// Checked before every hide. While it returns YES the splash stays on screen and the JS `hide()` rejects.
+ (void)setShouldBlockHide:(nullable BOOL (^)(void))shouldBlockHide;

@end

NS_ASSUME_NONNULL_END
