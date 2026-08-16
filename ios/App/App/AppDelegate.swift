import UIKit
import Capacitor
import GoogleSignIn

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Override point for customization after application launch.
        return true
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        // Called when the app was launched with a url. Feel free to add additional processing here,
        // but if you want the App API to support tracking app url opens, make sure to keep this call
        // GIDSignIn.handle(url) procesa la redirección de vuelta desde el
        // picker de cuentas de Google Sign-In — sin esto, "Continuar con
        // Google" nunca vuelve a la app en iOS.
        if GIDSignIn.sharedInstance.handle(url) {
            return true
        }
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        // Called when the app was launched with an activity, including Universal Links.
        // Feel free to add additional processing here, but if you want the App API to support
        // tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }

    // ── Notificaciones push ──────────────────────────────────────────────
    //
    // Estos tres métodos son los que @capacitor-firebase/messaging documenta
    // como obligatorios. El plugin no habla con APNs: escucha estas
    // notificaciones de Capacitor y recién ahí hace
    // Messaging.messaging().apnsToken = deviceToken. Capacitor DEFINE los
    // nombres pero no los emite —eso es trabajo del AppDelegate—, así que sin
    // esto el plugin no se entera por su cuenta.
    //
    // NO eran la causa de que iPhone nunca registrara un token, aunque este
    // comentario lo dijo hasta el 15/08/2026. La causa fue que la clave de API
    // de iOS estaba restringida a Places API en Google Cloud: Firebase
    // Installations respondía 403 y el SDK entraba en backoff de 24hs,
    // devolviendo "too many server requests" sin salir a la red. La prueba es
    // que la versión publicada en la App Store no tiene estos métodos y
    // registra tokens igual, porque el swizzling de Firebase le pasa el token
    // de APNs por su cuenta.
    //
    // Se dejan igual: es lo que el plugin pide, y depender del swizzling —que
    // se puede desactivar con FirebaseAppDelegateProxyEnabled, o cambiar entre
    // versiones del SDK— es frágil para algo que falla en silencio.

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        NotificationCenter.default.post(
            name: .capacitorDidRegisterForRemoteNotifications, object: deviceToken)
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        NotificationCenter.default.post(
            name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)
    }

    // Notificaciones con datos que llegan con la app abierta o en segundo
    // plano. Las nuestras traen la URL del pedido para abrirlo al tocarlas.
    func application(_ application: UIApplication, didReceiveRemoteNotification userInfo: [AnyHashable: Any], fetchCompletionHandler completionHandler: @escaping (UIBackgroundFetchResult) -> Void) {
        NotificationCenter.default.post(
            name: Notification.Name.init("didReceiveRemoteNotification"),
            object: completionHandler, userInfo: userInfo)
    }

}
