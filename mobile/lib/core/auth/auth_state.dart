import 'package:freezed_annotation/freezed_annotation.dart';

part 'auth_state.freezed.dart';

/// Estado de autenticación global.
///
/// Tres variantes:
///   - `initial`: aún no se sabe (al arrancar la app, antes de leer storage)
///   - `anonymous`: sin sesión activa
///   - `authenticated`: sesión válida; contiene perfil mínimo
@freezed
sealed class AuthState with _$AuthState {
  const factory AuthState.initial() = AuthInitial;
  const factory AuthState.anonymous() = AuthAnonymous;
  const factory AuthState.authenticated({
    required String userId,
    required String email,
  }) = AuthAuthenticated;
}
