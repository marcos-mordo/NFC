import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/api/api_exception.dart';
import '../../../../core/auth/auth_controller.dart';
import '../../../../core/auth/social_sign_in_service.dart';
import '../../../../core/env.dart';
import '../../data/auth_repository.dart';

/// Botones de Google y Apple Sign-In.
///
/// Se ocultan automáticamente si la configuración no está disponible:
///  - Google: requiere `GOOGLE_SERVER_CLIENT_ID` en --dart-define.
///  - Apple: solo se muestra en iOS/macOS.
///
/// El callback `onSuccess` se invoca tras login exitoso para que la pantalla
/// padre navegue al home.
class SocialSignInButtons extends ConsumerStatefulWidget {
  const SocialSignInButtons({
    required this.onSuccess,
    required this.onError,
    super.key,
  });

  final VoidCallback onSuccess;
  final ValueChanged<String> onError;

  @override
  ConsumerState<SocialSignInButtons> createState() => _SocialSignInButtonsState();
}

class _SocialSignInButtonsState extends ConsumerState<SocialSignInButtons> {
  bool _loading = false;

  Future<void> _handle(SocialSignInResult Function() trigger) async {
    setState(() => _loading = true);
    try {
      final result = await Future<SocialSignInResult>.sync(trigger);
      if (!mounted) return;
      switch (result) {
        case SocialSignInCancelled():
          break; // silencioso — el usuario cerró
        case SocialSignInError(:final message):
          widget.onError(message);
        case SocialSignInSuccess(:final idToken, :final provider):
          await _exchange(idToken: idToken, provider: provider);
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _exchange({required String idToken, required String provider}) async {
    try {
      final tokens = await ref.read(authRepositoryProvider).loginWithIdToken(
            provider: provider,
            idToken: idToken,
          );
      await ref.read(authControllerProvider.notifier).markAuthenticated(
            userId: '',
            email: '',
            accessToken: tokens.accessToken,
            refreshToken: tokens.refreshToken,
          );
      widget.onSuccess();
    } on ApiException catch (e) {
      widget.onError(e.userMessage);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final social = ref.read(socialSignInServiceProvider);
    final showGoogle = AppEnv.hasGoogleSignIn;
    final showApple = social.isAppleAvailable;

    if (!showGoogle && !showApple) return const SizedBox.shrink();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        Row(
          children: <Widget>[
            const Expanded(child: Divider()),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: Text(
                'o continúa con',
                style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
              ),
            ),
            const Expanded(child: Divider()),
          ],
        ),
        const SizedBox(height: 16),
        if (showGoogle)
          OutlinedButton.icon(
            onPressed: _loading
                ? null
                : () => _handle(() async => ref.read(socialSignInServiceProvider).signInWithGoogle()),
            icon: const Icon(Icons.g_mobiledata, size: 32),
            label: const Text('Continuar con Google'),
          ),
        if (showGoogle && showApple) const SizedBox(height: 12),
        if (showApple)
          OutlinedButton.icon(
            onPressed: _loading
                ? null
                : () => _handle(() async => ref.read(socialSignInServiceProvider).signInWithApple()),
            icon: const Icon(Icons.apple),
            label: const Text('Continuar con Apple'),
            style: OutlinedButton.styleFrom(
              foregroundColor: theme.colorScheme.onSurface,
              backgroundColor: theme.colorScheme.surface,
            ),
          ),
      ],
    );
  }
}
