import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:logger/logger.dart';

import '../auth/auth_storage.dart';
import '../env.dart';
import 'api_exception.dart';
import 'cert_pinning_interceptor.dart';

/// Cliente HTTP centralizado, con:
///
/// 1. **Bearer automático** desde [AuthStorage].
/// 2. **Refresh single-flight**: si llega 401, se intenta una sola rotación;
///    todas las peticiones en vuelo durante esa rotación esperan al mismo
///    refresh y retoman cuando termina.
/// 3. **Unwrap del envelope** del backend (`{success,data,meta}` → `data`).
/// 4. **Mapeo a [ApiException]** con mensajes user-friendly en español.
///
/// El cliente recibe un `onUnauthorized` callback para que un capa superior
/// (AuthController) limpie storage y haga logout cuando el refresh definitivamente
/// falla — así evitamos un acoplamiento directo en este archivo.
class ApiClient {
  ApiClient({
    required AuthStorage storage,
    required Future<void> Function() onUnauthorized,
  })  : _storage = storage,
        _onUnauthorized = onUnauthorized,
        dio = Dio(BaseOptions(
          baseUrl: AppEnv.apiUrl,
          connectTimeout: const Duration(seconds: 10),
          receiveTimeout: const Duration(seconds: 15),
          sendTimeout: const Duration(seconds: 15),
          headers: <String, String>{
            'Accept': 'application/json',
            'Content-Type': 'application/json',
          },
          validateStatus: (status) => status != null && status < 500,
        )) {
    // Cert pinning ANTES que los interceptors — si el cert no valida, ninguna
    // petición llegará a ejecutarse.
    dio.httpClientAdapter = buildPinnedAdapter();
    dio.interceptors.add(_buildInterceptor());
  }

  final AuthStorage _storage;
  final Future<void> Function() _onUnauthorized;
  final Dio dio;
  final Logger _log = Logger(printer: PrettyPrinter(methodCount: 0, lineLength: 80));

  Completer<String?>? _refreshCompleter;

  InterceptorsWrapper _buildInterceptor() {
    return InterceptorsWrapper(
      onRequest: (options, handler) async {
        // Bearer si hay token y la petición no opta-out
        if (options.extra['authRequired'] != false) {
          final token = await _storage.readAccessToken();
          if (token != null && token.isNotEmpty) {
            options.headers['Authorization'] = 'Bearer $token';
          }
        }
        handler.next(options);
      },
      onResponse: (response, handler) {
        // Unwrap envelope si aplica
        final data = response.data;
        if (data is Map<String, dynamic> &&
            data.containsKey('success') &&
            data.containsKey('data')) {
          response.data = data['data'];
        }
        handler.next(response);
      },
      onError: (err, handler) async {
        // Intentar refresh si:
        //   - 401 en una petición autenticada
        //   - no es ya el endpoint de refresh
        //   - no hemos reintentado ya esta misma request
        final reqOptions = err.requestOptions;
        final isAuthEndpoint = reqOptions.path.contains('/auth/refresh') ||
            reqOptions.path.contains('/auth/login');
        final alreadyRetried = reqOptions.extra['retried'] == true;

        if (err.response?.statusCode == 401 && !isAuthEndpoint && !alreadyRetried) {
          final newToken = await _refreshSingleFlight();
          if (newToken != null) {
            reqOptions.extra['retried'] = true;
            reqOptions.headers['Authorization'] = 'Bearer $newToken';
            try {
              final retry = await dio.fetch<dynamic>(reqOptions);
              return handler.resolve(retry);
            } catch (e) {
              return handler.reject(_asDioError(e, reqOptions));
            }
          } else {
            await _onUnauthorized();
          }
        }

        return handler.next(err);
      },
    );
  }

  /// Garantiza una única rotación de refresh aunque múltiples peticiones
  /// reciban 401 simultáneamente — todas esperan al mismo completer.
  Future<String?> _refreshSingleFlight() async {
    final existing = _refreshCompleter;
    if (existing != null && !existing.isCompleted) {
      return existing.future;
    }
    final completer = Completer<String?>();
    _refreshCompleter = completer;

    final refresh = await _storage.readRefreshToken();
    if (refresh == null || refresh.isEmpty) {
      completer.complete(null);
      return completer.future;
    }

    try {
      final res = await Dio(BaseOptions(baseUrl: AppEnv.apiUrl)).post<Map<String, dynamic>>(
        '/auth/refresh',
        data: <String, String>{'refreshToken': refresh},
      );
      final payload = (res.data?['data'] ?? res.data) as Map<String, dynamic>;
      final accessToken = payload['accessToken'] as String;
      final refreshToken = payload['refreshToken'] as String;
      await _storage.writeTokens(accessToken: accessToken, refreshToken: refreshToken);
      completer.complete(accessToken);
    } catch (e, st) {
      _log.w('Refresh falló', error: e, stackTrace: st);
      completer.complete(null);
    }
    return completer.future;
  }

  DioException _asDioError(Object e, RequestOptions opts) {
    if (e is DioException) return e;
    return DioException(requestOptions: opts, error: e);
  }

  /// Mapea cualquier [DioException] a una [ApiException] amigable.
  ApiException mapError(Object error) {
    if (error is ApiException) return error;
    if (error is! DioException) return ApiException.unknown(error);

    if (error.type == DioExceptionType.connectionError ||
        error.type == DioExceptionType.connectionTimeout) {
      return ApiException.network();
    }
    if (error.type == DioExceptionType.receiveTimeout ||
        error.type == DioExceptionType.sendTimeout) {
      return ApiException.timeout();
    }

    final status = error.response?.statusCode ?? -1;
    final body = error.response?.data;
    final serverMessage = body is Map<String, dynamic>
        ? (body['message'] ?? body['error']) as Object?
        : null;
    final message = serverMessage is String
        ? serverMessage
        : (serverMessage is List ? serverMessage.join(', ') : 'Error $status');

    return ApiException(
      userMessage: _humanize(status, message),
      statusCode: status,
      code: body is Map<String, dynamic> ? body['error'] as String? : null,
      raw: error,
    );
  }

  String _humanize(int status, String serverMessage) {
    switch (status) {
      case 400:
      case 422:
        return serverMessage;
      case 401:
        return 'Sesión expirada o credenciales inválidas.';
      case 403:
        return 'No tienes permiso para esta acción.';
      case 404:
        return 'No encontrado.';
      case 409:
        return serverMessage; // ej: "Ya existe una cuenta con ese email"
      case 429:
        return 'Demasiados intentos. Inténtalo de nuevo en unos minutos.';
      default:
        return 'Error del servidor. Inténtalo más tarde.';
    }
  }
}

/// Provider raíz del cliente API. Recibe el logout callback inyectado por
/// el `AuthController` para romper el ciclo.
final apiClientProvider = Provider<ApiClient>((ref) {
  final storage = ref.watch(authStorageProvider);
  return ApiClient(
    storage: storage,
    onUnauthorized: () async {
      // Importante: NO podemos hacer ref.read(authControllerProvider).logout()
      // aquí porque crearía ciclo. Limpiamos storage; el AuthController
      // detectará la falta de tokens en el siguiente restore.
      await storage.clear();
    },
  );
});
