import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../app/router.dart';
import '../../../core/api/api_exception.dart';
import '../../../core/validators.dart';
import '../../../core/widgets/app_text_field.dart';
import '../../../core/widgets/auth_scaffold.dart';
import '../../../core/widgets/error_banner.dart';
import '../../../core/widgets/primary_button.dart';
import '../data/auth_repository.dart';

/// Pantalla activada por deep link `nfctransporte://reset-password?token=...`.
///
/// Si no llega token, mostramos UI de error con vínculo a forgot-password.
class ResetPasswordScreen extends ConsumerStatefulWidget {
  const ResetPasswordScreen({required this.token, super.key});

  final String? token;

  @override
  ConsumerState<ResetPasswordScreen> createState() => _ResetPasswordScreenState();
}

class _ResetPasswordScreenState extends ConsumerState<ResetPasswordScreen> {
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  bool _loading = false;
  bool _done = false;
  String? _error;
  String? _passwordError;
  String? _confirmError;

  @override
  void dispose() {
    _password.dispose();
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _passwordError = Validators.password(_password.text);
      _confirmError = Validators.confirm(_confirm.text, _password.text);
    });
    if (_passwordError != null || _confirmError != null) return;
    if (widget.token == null || widget.token!.isEmpty) {
      setState(() => _error = 'Falta el token. Pide un nuevo enlace de recuperación.');
      return;
    }

    setState(() => _loading = true);
    try {
      await ref
          .read(authRepositoryProvider)
          .resetPassword(token: widget.token!, newPassword: _password.text);
      if (mounted) setState(() => _done = true);
    } on ApiException catch (e) {
      setState(() => _error = e.userMessage);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (widget.token == null || widget.token!.isEmpty) {
      return AuthScaffold(
        title: 'Enlace incompleto',
        subtitle: 'Falta el código de verificación. Solicita un nuevo enlace.',
        child: PrimaryButton(
          label: 'Solicitar nuevo enlace',
          onPressed: () => context.go(Routes.forgotPassword),
        ),
      );
    }

    if (_done) {
      return AuthScaffold(
        title: 'Contraseña actualizada',
        subtitle: 'Ya puedes iniciar sesión con tu nueva contraseña.',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            const Icon(Icons.check_circle_outline, size: 80, color: Colors.green),
            const SizedBox(height: 24),
            PrimaryButton(
              label: 'Ir al login',
              onPressed: () => context.go(Routes.login),
              icon: Icons.login,
            ),
          ],
        ),
      );
    }

    return AuthScaffold(
      title: 'Nueva contraseña',
      subtitle: 'Define una contraseña segura para tu cuenta',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          if (_error != null) ...<Widget>[
            ErrorBanner(message: _error!, onDismiss: () => setState(() => _error = null)),
            const SizedBox(height: 16),
          ],
          AppTextField(
            controller: _password,
            label: 'Nueva contraseña',
            obscure: true,
            helperText: 'Mín 10 con mayúscula, minúscula, dígito y símbolo',
            autofillHints: const <String>[AutofillHints.newPassword],
            errorText: _passwordError,
            prefixIcon: const Icon(Icons.lock_outline),
          ),
          const SizedBox(height: 12),
          AppTextField(
            controller: _confirm,
            label: 'Confirma la contraseña',
            obscure: true,
            errorText: _confirmError,
            onSubmitted: (_) => _submit(),
          ),
          const SizedBox(height: 24),
          PrimaryButton(
            label: 'Cambiar contraseña',
            isLoading: _loading,
            onPressed: _submit,
          ),
        ],
      ),
    );
  }
}
