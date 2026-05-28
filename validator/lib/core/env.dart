/// Configuración inyectada en build. Solo URL del backend — el token de
/// servicio se obtiene en onboarding (escaneado o introducido manualmente)
/// y se guarda en secure storage. NUNCA hardcodeado.
abstract final class ValidatorEnv {
  static const String apiUrl = String.fromEnvironment(
    'API_URL',
    defaultValue: 'http://10.0.2.2:3000/api/v1',
  );

  static const String flavor = String.fromEnvironment('FLAVOR', defaultValue: 'dev');

  static bool get isDev => flavor == 'dev';
  static bool get isProd => flavor == 'prod';

  /// Si está activo, el validador NO entra en modo kiosko (útil en debug).
  static const bool disableKioskMode =
      bool.fromEnvironment('DISABLE_KIOSK', defaultValue: false);
}
