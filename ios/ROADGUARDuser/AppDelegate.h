#import <RCTAppDelegate.h>
#import <UIKit/UIKit.h>
#import <Mapbox/Mapbox.h>  // Import Mapbox

@interface AppDelegate : EXAppDelegateWrapper
@end

@implementation AppDelegate

- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(NSDictionary *)launchOptions
{
  // Initialize Mapbox with access token
  [MGLAccountManager setAccessToken:@"YOUR_MAPBOX_ACCESS_TOKEN"];
  return [super application:application didFinishLaunchingWithOptions:launchOptions];
}

@end