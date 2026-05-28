import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../app/router.dart';
import '../../../core/api/api_exception.dart';
import '../../../core/auth/auth_controller.dart';
import '../../../core/widgets/app_text_field.dart';
import '../../../core/widgets/auth_scaffold.dart';
import '../../../core/widgets/error_banner.dart';
import '../../../core/widgets/primary_button.dart';
import '../../../core/validators.dart';
import '../data/auth_repository.dart';
import 'widgets/social_sign_in_buttons.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _emailCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();

  bool _loading = false;
  String? _error;
  String? _emailError;
  String? _passwordError;

  @override
  void dispose() {
    _emailCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _emailError = Validators.email(_emailCtrl.text);
      _passwordError = Validators.required(_passwordCtrl.text, field: 'La contraseña');
      _error = null;
    });
    if (_emailError != null || _passwordError != null) return;

    setState(() => _loading = true);
    try {
      final repo = ref.read(authRepositoryProvider);
      final tokens = await repo.login(
        email: _emailCtrl.text,
        password: _passwordCtrl.text,
      );
      // Decode JWT en el controller (lee `sub`/`email`); aquí pasamos vacío email,
      // que el controller resolverá del JWT real.
      await ref.read(authControllerProvider.notifier).markAuthenticated(
            userId: '',
            email: _emailCtrl.text.trim(),
            accessToken: tokens.accessToken,
            refreshToken: tokens.refreshToken,
          );
      if (mounted) context.go(Routes.home);
    } on ApiException catch (e) {
      setState(() => _error = e.userMessage);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AuthScaffold(
      showBack: false,
      title: 'Bienvenido',
      subtitle: 'Inicia sesión para acceder a tu tarjeta de transporte',
      child: Form(
        key: _formKey,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            if (_error != null) ...<Widget>[
              ErrorBanner(message: _error!, onDismiss: () => setState(() => _error = null)),
              const SizedBox(height: 16),
            ],
            AppTextField(
              controller: _emailCtrl,
              label: 'Email',
              hint: 'tu@email.com',
              keyboardType: TextInputType.emailAddress,
              autofillHints: const <String>[AutofillHints.email, AutofillHints.username],
              textInputAction: TextInputAction.next,
              errorText: _emailError,
              prefixIcon: const Icon(Icons.email_outlined),
            ),
            const SizedBox(height: 16),
            AppTextField(
              controller: _passwordCtrl,
              label: 'Contraseña',
              obscure: true,
              autofillHints: const <String>[AutofillHints.password],
              textInputAction: TextInputAction.done,
              errorText: _passwordError,
              prefixIcon: const Icon(Icons.lock_outline),
              onSubmitted: (_) => _submit(),
            ),
            Align(
              alignment: Alignment.centerRight,
              child: TextButton(
                onPressed: () => context.push(Routes.forgotPassword),
                child: const Text('¿Olvidaste tu contraseña?'),
              ),
            ),
            const SizedBox(height: 8),
            PrimaryButton(
              label: 'Entrar',
              isLoading: _loading,
              onPressed: _submit,
              icon: Icons.login,
            ),
            const SizedBox(height: 24),
            SocialSignInButtons(
              onSuccess: () => context.go(Routes.home),
              onError: (msg) => setState(() => _error = msg),
            ),
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: <Widget>[
                const Text('¿Aún no tienes cuenta?'),
                TextButton(
                  onPressed: () => context.push(Routes.register),
                  child: const Text('Regístrate'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
