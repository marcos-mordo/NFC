import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../app/router.dart';
import '../../../core/api/api_exception.dart';
import '../../../core/widgets/auth_scaffold.dart';
import '../../../core/widgets/primary_button.dart';
import '../data/auth_repository.dart';

/// Activada por deep link `nfctransporte://verify-email?token=...`.
/// Verifica automáticamente al montar y muestra resultado.
class VerifyEmailScreen extends ConsumerStatefulWidget {
  const VerifyEmailScreen({required this.token, super.key});

  final String? token;

  @override
  ConsumerState<VerifyEmailScreen> createState() => _VerifyEmailScreenState();
}

class _VerifyEmailScreenState extends ConsumerState<VerifyEmailScreen> {
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _verify();
  }

  Future<void> _verify() async {
    if (widget.token == null || widget.token!.isEmpty) {
      setState(() {
        _loading = false;
        _error = 'Falta el token de verificación.';
      });
      return;
    }
    try {
      await ref.read(authRepositoryProvider).verifyEmail(widget.token!);
      if (mounted) setState(() => _loading = false);
    } on ApiException catch (e) {
      if (mounted) setState(() {
        _loading = false;
        _error = e.userMessage;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const AuthScaffold(
        title: 'Verificando tu email',
        subtitle: 'Un momento mientras confirmamos…',
        child: Center(child: Padding(padding: EdgeInsets.all(40), child: CircularProgressIndicator())),
      );
    }

    if (_error != null) {
      return AuthScaffold(
        title: 'No se pudo verificar',
        subtitle: _error!,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            const Icon(Icons.error_outline, size: 80, color: Colors.redAccent),
            const SizedBox(height: 24),
            PrimaryButton(
              label: 'Volver al login',
              onPressed: () => context.go(Routes.login),
            ),
          ],
        ),
      );
    }

    return AuthScaffold(
      title: '¡Email verificado!',
      subtitle: 'Tu cuenta está activa. Ya puedes iniciar sesión.',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          const Icon(Icons.verified_outlined, size: 80, color: Colors.green),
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
}
