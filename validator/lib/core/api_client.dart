import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'env.dart';
import 'storage.dart';

/// Cliente HTTP del validador.
///
/// Diferencias con el cliente de la app de usuario:
///  - **Sin refresh tokens**: el validador usa `X-Validator-Token` opaco que
///    nunca caduca. Si el backend devuelve 401, significa que el admin ha
///    rotado el token → llevamos al usuario a re-onboarding.
///  - **Auto-unwrap del envelope** del backend (`{success,data,meta}`).
///  - **Sin throttler local** — el rate limit lo aplica el servidor (120 req/min).
class ValidatorApiClient {
  ValidatorApiClient({
    required ValidatorStorage storage,
    required Future<void> Function() onTokenInvalid,
  }) : _storage = storage,
       _onTokenInvalid = onTokenInvalid,
       dio = Dio(BaseOptions(
         baseUrl: ValidatorEnv.apiUrl,
         connectTimeout: const Duration(seconds: 5),
         receiveTimeout: const Duration(seconds: 8),
         sendTimeout: const Duration(seconds: 8),
         headers: <String, String>{
           'Accept': 'application/json',
           'Content-Type': 'application/json',
         },
         validateStatus: (s) => s != null && s < 500,
       )) {
    dio.interceptors.add(_buildInterceptor());
  }

  final ValidatorStorage _storage;
  final Future<void> Function() _onTokenInvalid;
  final Dio dio;

  InterceptorsWrapper _buildInterceptor() {
    return InterceptorsWrapper(
      onRequest: (options, handler) async {
        final token = await _storage.readToken();
        if (token != null && token.isNotEmpty) {
          options.headers['X-Validator-Token'] = token;
        }
        handler.next(options);
      },
      onResponse: (response, handler) {
        final data = response.data;
        if (data is Map<String, dynamic> &&
            data.containsKey('success') &&
            data.containsKey('data')) {
          response.data = data['data'];
        }
        handler.next(response);
      },
      onError: (err, handler) async {
        if (err.response?.statusCode == 401) {
          // Token rotado o revocado → forzar re-onboarding
          await _storage.clear();
          await _onTokenInvalid();
        }
        handler.next(err);
      },
    );
  }
}

final validatorApiClientProvider = Provider<ValidatorApiClient>((ref) {
  final storage = ref.watch(validatorStorageProvider);
  return ValidatorApiClient(
    storage: storage,
    onTokenInvalid: () async {
      // Acción real (navegar a onboarding) la maneja el router al observar
      // el provider `serviceTokenProvider` que se invalida al limpiar storage.
    },
  );
});
