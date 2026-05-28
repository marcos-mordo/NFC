/// Configuración de entorno inyectada en build con `--dart-define`.
///
/// Uso:
///   flutter run --dart-define=API_URL=http://10.0.2.2:3000/api/v1
///
/// `10.0.2.2` es la IP del host desde el emulador Android (no `localhost`).
/// En iOS Simulator funciona `localhost` directamente.
abstract final class AppEnv {
  static const String apiUrl = String.fromEnvironment(
    'API_URL',
    defaultValue: 'http://localhost:3000/api/v1',
  );

  static const String wsUrl = String.fromEnvironment(
    'WS_URL',
    defaultValue: 'http://localhost:3000',
  );

  /// Stripe publishable key — pública, segura para incluir en el cliente.
  /// Sin key → flujo Stripe deshabilitado (modo demo con mock backend).
  static const String stripePublishableKey = String.fromEnvironment(
    'STRIPE_PUBLISHABLE_KEY',
    defaultValue: '',
  );

  /// Merchant identifier de Apple Pay configurado en Apple Developer.
  /// Debe coincidir con el `merchantId` en el certificado de Apple Pay.
  static const String applePayMerchantId = String.fromEnvironment(
    'APPLE_PAY_MERCHANT_ID',
    defaultValue: 'merchant.local.nfc-elpuerto',
  );

  /// Google Sign-In server client ID — debe coincidir con `GOOGLE_CLIENT_ID`
  /// del backend para que el id_token sea verificable allí.
  static const String googleServerClientId = String.fromEnvironment(
    'GOOGLE_SERVER_CLIENT_ID',
    defaultValue: '',
  );

  /// Build flavor — afecta feature flags, analytics, etc.
  static const String flavor = String.fromEnvironment('FLAVOR', defaultValue: 'dev');

  /// Esquema de deep links (sin `://`). Apple/Google validan en plist/manifest.
  static const String deepLinkScheme = 'nfctransporte';

  static bool get isDev => flavor == 'dev';
  static bool get isStaging => flavor == 'staging';
  static bool get isProd => flavor == 'prod';

  static bool get hasStripe => stripePublishableKey.isNotEmpty;
  static bool get hasGoogleSignIn => googleServerClientId.isNotEmpty;
}
