import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/api_exception.dart';

/// Repositorio thin que envuelve los endpoints `/v1/auth/*` del backend.
///
/// Política:
///   - Cada método lanza [ApiException] con `userMessage` ya en español.
///   - No persiste tokens — eso lo hace [AuthController] tras recibir el
///     resultado, para mantener responsabilidad única.
class AuthRepository {
  AuthRepository(this._client);

  final ApiClient _client;

  Future<AuthTokens> login({required String email, required String password, String? deviceId}) async {
    try {
      final res = await _client.dio.post<Map<String, dynamic>>(
        '/auth/login',
        data: <String, dynamic>{
          'email': email.trim(),
          'password': password,
          if (deviceId != null) 'deviceId': deviceId,
        },
      );
      return AuthTokens.fromJson(res.data!);
    } catch (e) {
      throw _client.mapError(e);
    }
  }

  Future<void> register({
    required String email,
    required String password,
    required String firstName,
    required String lastName,
    String? phone,
  }) async {
    try {
      await _client.dio.post<dynamic>(
        '/auth/register',
        data: <String, dynamic>{
          'email': email.trim(),
          'password': password,
          'firstName': firstName.trim(),
          'lastName': lastName.trim(),
          if (phone != null && phone.isNotEmpty) 'phone': phone.trim(),
          'acceptTerms': true,
          'acceptPrivacy': true,
        },
      );
    } catch (e) {
      throw _client.mapError(e);
    }
  }

  Future<void> forgotPassword(String email) async {
    try {
      await _client.dio.post<dynamic>(
        '/auth/password/forgot',
        data: <String, String>{'email': email.trim()},
      );
    } catch (e) {
      // Por diseño, el backend devuelve 204 incluso si el email no existe.
      // Solo dejamos pasar errores reales de red.
      throw _client.mapError(e);
    }
  }

  Future<void> resetPassword({required String token, required String newPassword}) async {
    try {
      await _client.dio.post<dynamic>(
        '/auth/password/reset',
        data: <String, String>{'token': token, 'newPassword': newPassword},
      );
    } catch (e) {
      throw _client.mapError(e);
    }
  }

  Future<void> verifyEmail(String token) async {
    try {
      await _client.dio.post<dynamic>(
        '/auth/email/verify',
        data: <String, String>{'token': token},
      );
    } catch (e) {
      throw _client.mapError(e);
    }
  }

  Future<void> resendVerification() async {
    try {
      await _client.dio.post<dynamic>('/auth/email/send-verification');
    } catch (e) {
      throw _client.mapError(e);
    }
  }

  /// Login con id_token nativo (Google o Apple).
  Future<AuthTokens> loginWithIdToken({
    required String provider,
    required String idToken,
    String? deviceId,
  }) async {
    try {
      final res = await _client.dio.post<Map<String, dynamic>>(
        '/auth/oauth/exchange',
        data: <String, dynamic>{
          'provider': provider,
          'idToken': idToken,
          if (deviceId != null) 'deviceId': deviceId,
        },
      );
      return AuthTokens.fromJson(res.data!);
    } catch (e) {
      throw _client.mapError(e);
    }
  }
}

/// DTO interno con los tokens y un perfil mínimo del JWT.
class AuthTokens {
  AuthTokens({
    required this.accessToken,
    required this.refreshToken,
    required this.accessTokenExpiresIn,
    required this.refreshTokenExpiresIn,
  });

  factory AuthTokens.fromJson(Map<String, dynamic> json) => AuthTokens(
        accessToken: json['accessToken'] as String,
        refreshToken: json['refreshToken'] as String,
        accessTokenExpiresIn: json['accessTokenExpiresIn'] as int,
        refreshTokenExpiresIn: json['refreshTokenExpiresIn'] as int,
      );

  final String accessToken;
  final String refreshToken;
  final int accessTokenExpiresIn;
  final int refreshTokenExpiresIn;
}

final authRepositoryProvider = Provider<AuthRepository>((ref) {
  return AuthRepository(ref.watch(apiClientProvider));
});
