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

class RegisterScreen extends ConsumerStatefulWidget {
  const RegisterScreen({super.key});

  @override
  ConsumerState<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends ConsumerState<RegisterScreen> {
  final _firstName = TextEditingController();
  final _lastName = TextEditingController();
  final _email = TextEditingController();
  final _phone = TextEditingController();
  final _password = TextEditingController();
  final _confirm = TextEditingController();

  bool _loading = false;
  bool _accepted = false;
  String? _error;
  final Map<String, String?> _fieldErrors = <String, String?>{};
  bool _success = false;

  @override
  void dispose() {
    _firstName.dispose();
    _lastName.dispose();
    _email.dispose();
    _phone.dispose();
    _password.dispose();
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _fieldErrors['firstName'] = Validators.required(_firstName.text, field: 'El nombre');
      _fieldErrors['lastName'] = Validators.required(_lastName.text, field: 'Los apellidos');
      _fieldErrors['email'] = Validators.email(_email.text);
      _fieldErrors['phone'] = Validators.phone(_phone.text);
      _fieldErrors['password'] = Validators.password(_password.text);
      _fieldErrors['confirm'] = Validators.confirm(_confirm.text, _password.text);
      _error = !_accepted ? 'Debes aceptar los términos y la política de privacidad.' : null;
    });
    if (_fieldErrors.values.any((v) => v != null) || _error != null) return;

    setState(() => _loading = true);
    try {
      await ref.read(authRepositoryProvider).register(
            email: _email.text,
            password: _password.text,
            firstName: _firstName.text,
            lastName: _lastName.text,
            phone: _phone.text,
          );
      if (mounted) setState(() => _success = true);
    } on ApiException catch (e) {
      setState(() => _error = e.userMessage);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_success) {
      return AuthScaffold(
        title: '¡Casi listo!',
        subtitle: 'Te hemos enviado un email para confirmar tu cuenta.',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            const Icon(Icons.mark_email_read_outlined, size: 80, color: Colors.green),
            const SizedBox(height: 24),
            Text(
              'Revisa tu bandeja de entrada en ${_email.text.trim()} y pulsa el enlace para activar la cuenta.',
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.bodyLarge,
            ),
            const SizedBox(height: 32),
            PrimaryButton(
              label: 'Volver al login',
              onPressed: () => context.go(Routes.login),
              icon: Icons.arrow_back,
            ),
          ],
        ),
      );
    }

    return AuthScaffold(
      title: 'Crear cuenta',
      subtitle: 'Regístrate para empezar a usar la tarjeta virtual',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          if (_error != null) ...<Widget>[
            ErrorBanner(message: _error!, onDismiss: () => setState(() => _error = null)),
            const SizedBox(height: 16),
          ],
          Row(children: <Widget>[
            Expanded(
              child: AppTextField(
                controller: _firstName,
                label: 'Nombre',
                autofillHints: const <String>[AutofillHints.givenName],
                textInputAction: TextInputAction.next,
                errorText: _fieldErrors['firstName'],
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: AppTextField(
                controller: _lastName,
                label: 'Apellidos',
                autofillHints: const <String>[AutofillHints.familyName],
                textInputAction: TextInputAction.next,
                errorText: _fieldErrors['lastName'],
              ),
            ),
          ]),
          const SizedBox(height: 12),
          AppTextField(
            controller: _email,
            label: 'Email',
            keyboardType: TextInputType.emailAddress,
            autofillHints: const <String>[AutofillHints.email],
            textInputAction: TextInputAction.next,
            errorText: _fieldErrors['email'],
            prefixIcon: const Icon(Icons.email_outlined),
          ),
          const SizedBox(height: 12),
          AppTextField(
            controller: _phone,
            label: 'Teléfono (opcional)',
            hint: '+34 600 11 22 33',
            keyboardType: TextInputType.phone,
            autofillHints: const <String>[AutofillHints.telephoneNumber],
            textInputAction: TextInputAction.next,
            errorText: _fieldErrors['phone'],
            prefixIcon: const Icon(Icons.phone_outlined),
          ),
          const SizedBox(height: 12),
          AppTextField(
            controller: _password,
            label: 'Contraseña',
            obscure: true,
            helperText: 'Mín 10 caracteres con mayúscula, minúscula, dígito y símbolo',
            autofillHints: const <String>[AutofillHints.newPassword],
            textInputAction: TextInputAction.next,
            errorText: _fieldErrors['password'],
            prefixIcon: const Icon(Icons.lock_outline),
          ),
          const SizedBox(height: 12),
          AppTextField(
            controller: _confirm,
            label: 'Confirma la contraseña',
            obscure: true,
            autofillHints: const <String>[AutofillHints.newPassword],
            textInputAction: TextInputAction.done,
            errorText: _fieldErrors['confirm'],
            prefixIcon: const Icon(Icons.lock_outline),
            onSubmitted: (_) => _submit(),
          ),
          const SizedBox(height: 12),
          CheckboxListTile(
            value: _accepted,
            onChanged: (v) => setState(() => _accepted = v ?? false),
            contentPadding: EdgeInsets.zero,
            controlAffinity: ListTileControlAffinity.leading,
            title: const Text(
              'Acepto los términos de uso y la política de privacidad',
              style: TextStyle(fontSize: 13),
            ),
          ),
          const SizedBox(height: 8),
          PrimaryButton(
            label: 'Crear cuenta',
            isLoading: _loading,
            onPressed: _submit,
          ),
        ],
      ),
    );
  }
}
