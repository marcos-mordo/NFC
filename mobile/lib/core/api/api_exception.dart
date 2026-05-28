/// Excepción enriquecida que se propaga desde [ApiClient] a la UI.
///
/// La UI consume `userMessage` directamente — siempre en español, listo para
/// mostrar en un `SnackBar` o `ErrorBanner`. Los detalles técnicos quedan en
/// `code` y `raw` para logging/Sentry.
class ApiException implements Exception {
  ApiException({
    required this.userMessage,
    required this.statusCode,
    this.code,
    this.raw,
  });

  factory ApiException.network() => ApiException(
        userMessage: 'No hay conexión. Comprueba tu Internet e inténtalo de nuevo.',
        statusCode: 0,
        code: 'network',
      );

  factory ApiException.timeout() => ApiException(
        userMessage: 'La conexión está tardando demasiado. Inténtalo de nuevo.',
        statusCode: 0,
        code: 'timeout',
      );

  factory ApiException.unknown([Object? raw]) => ApiException(
        userMessage: 'Ha ocurrido un error inesperado. Inténtalo más tarde.',
        statusCode: -1,
        code: 'unknown',
        raw: raw,
      );

  final String userMessage;
  final int statusCode;
  final String? code;
  final Object? raw;

  @override
  String toString() => 'ApiException($statusCode $code): $userMessage';
}
