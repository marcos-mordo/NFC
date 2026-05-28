import 'dart:io' show Platform;

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:sign_in_with_apple/sign_in_with_apple.dart';

import '../env.dart';

/// Resultado de un sign-in nativo. Contiene el `idToken` que se envía
/// al backend en `/auth/oauth/exchange`.
sealed class SocialSignInResult {
  const SocialSignInResult();
}

class SocialSignInSuccess extends SocialSignInResult {
  const SocialSignInSuccess({required this.idToken, required this.provider});
  final String idToken;
  final String provider;
}

class SocialSignInCancelled extends SocialSignInResult {
  const SocialSignInCancelled();
}

class SocialSignInError extends SocialSignInResult {
  const SocialSignInError(this.message);
  final String message;
}

/// Sign-in nativo con Google (Android/iOS) y Apple (iOS).
///
/// Características:
///  - Google: usa `serverClientId` para que el `idToken` lo pueda verificar el
///    backend con el mismo client ID. Sin `GOOGLE_SERVER_CLIENT_ID`, devuelve error.
///  - Apple: solo iOS. En Android se podría hacer un flujo web pero queda fuera
///    de fase 2.C (queda como mejora futura).
///  - Devuelve `SocialSignInCancelled` si el usuario cierra el diálogo — la UI
///    no debería mostrar error en ese caso.
class SocialSignInService {
  GoogleSignIn? _google;

  GoogleSignIn _ensureGoogle() {
    return _google ??= GoogleSignIn(
      scopes: const <String>['email', 'profile', 'openid'],
      serverClientId: AppEnv.googleServerClientId,
    );
  }

  Future<SocialSignInResult> signInWithGoogle() async {
    if (!AppEnv.hasGoogleSignIn) {
      return const SocialSignInError(
        'Google Sign-In no configurado en este build (falta GOOGLE_SERVER_CLIENT_ID)',
      );
    }
    try {
      final google = _ensureGoogle();
      final account = await google.signIn();
      if (account == null) return const SocialSignInCancelled();
      final auth = await account.authentication;
      final idToken = auth.idToken;
      if (idToken == null || idToken.isEmpty) {
        return const SocialSignInError('Google no devolvió id_token');
      }
      return SocialSignInSuccess(idToken: idToken, provider: 'GOOGLE');
    } catch (e) {
      return SocialSignInError(e.toString());
    }
  }

  bool get isAppleAvailable => Platform.isIOS || Platform.isMacOS;

  Future<SocialSignInResult> signInWithApple() async {
    if (!isAppleAvailable) {
      return const SocialSignInError('Apple Sign-In sólo disponible en iOS/macOS');
    }
    try {
      final cred = await SignInWithApple.getAppleIDCredential(
        scopes: <AppleIDAuthorizationScopes>[
          AppleIDAuthorizationScopes.email,
          AppleIDAuthorizationScopes.fullName,
        ],
      );
      final idToken = cred.identityToken;
      if (idToken == null || idToken.isEmpty) {
        return const SocialSignInError('Apple no devolvió identityToken');
      }
      return SocialSignInSuccess(idToken: idToken, provider: 'APPLE');
    } on SignInWithAppleAuthorizationException catch (e) {
      if (e.code == AuthorizationErrorCode.canceled) {
        return const SocialSignInCancelled();
      }
      return SocialSignInError(e.message);
    } catch (e) {
      return SocialSignInError(e.toString());
    }
  }

  Future<void> signOutGoogle() async {
    if (_google != null) await _google!.signOut();
  }
}

final socialSignInServiceProvider = Provider<SocialSignInService>((_) => SocialSignInService());
