import 'dart:async';
import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/api_client.dart';
import 'auth_state.dart';
import 'auth_storage.dart';

/// Singleton de storage seguro. Se expone como Provider para poder mockearlo en tests.
final authStorageProvider = Provider<AuthStorage>((_) => AuthStorage());

/// Controlador raíz de auth.
///
/// Responsabilidades:
///  - Restaurar sesión al arrancar (lee storage + verifica access decodificando jti/expiración)
///  - Exponer `state` reactivo para el router y la UI
///  - Mutar el estado tras login / logout / register
///
/// Usa el patrón [StateNotifier] (más explícito que `Notifier` para state machines pequeños).
class AuthController extends StateNotifier<AuthState> {
  AuthController(this._storage, this._client) : super(const AuthState.initial()) {
    unawaited(_restore());
  }

  final AuthStorage _storage;
  final ApiClient _client;

  Future<void> _restore() async {
    final accessToken = await _storage.readAccessToken();
    if (accessToken == null || accessToken.isEmpty) {
      state = const AuthState.anonymous();
      return;
    }
    final payload = _decodeJwtPayload(accessToken);
    final expSec = payload?['exp'] as int?;
    if (expSec != null && DateTime.now().millisecondsSinceEpoch ~/ 1000 >= expSec) {
      // Access expirado. Intentar refresh con el interceptor en la primera llamada.
      // Aquí marcamos authenticated provisional para que el router permita arrancar;
      // si el refresh falla, ApiClient.onUnauthorized → llamará a logout().
    }
    state = AuthState.authenticated(
      userId: payload?['sub'] as String? ?? '',
      email: payload?['email'] as String? ?? '',
    );
  }

  Future<void> markAuthenticated({
    required String userId,
    required String email,
    required String accessToken,
    required String refreshToken,
  }) async {
    await _storage.writeTokens(accessToken: accessToken, refreshToken: refreshToken);
    state = AuthState.authenticated(userId: userId, email: email);
  }

  Future<void> logout() async {
    final refreshToken = await _storage.readRefreshToken();
    if (refreshToken != null) {
      // Best-effort: avisamos al backend para revocar el refresh
      try {
        await _client.dio.post<dynamic>('/auth/logout', data: {'refreshToken': refreshToken});
      } catch (_) {
        // Si falla (sin red, ya revocado, etc.) seguimos con el logout local.
      }
    }
    await _storage.clear();
    state = const AuthState.anonymous();
  }

  Map<String, dynamic>? _decodeJwtPayload(String jwt) {
    try {
      final parts = jwt.split('.');
      if (parts.length != 3) return null;
      final normalized = base64Url.normalize(parts[1]);
      final json = utf8.decode(base64Url.decode(normalized));
      return jsonDecode(json) as Map<String, dynamic>;
    } catch (_) {
      return null;
    }
  }
}

final authControllerProvider = StateNotifierProvider<AuthController, AuthState>((ref) {
  final storage = ref.watch(authStorageProvider);
  final client = ref.watch(apiClientProvider);
  return AuthController(storage, client);
});
