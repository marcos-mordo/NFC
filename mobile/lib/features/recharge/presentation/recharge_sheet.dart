import 'dart:io' show Platform;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../core/models/recharge.dart';
import '../../../core/widgets/error_banner.dart';
import '../../../core/widgets/primary_button.dart';
import 'recharge_controller.dart';

/// Bottom sheet de recarga.
///
/// UX:
///   - Presets habituales en transporte (5, 10, 20, 50€). Tope 200€ por
///     política antifraude del backend.
///   - Selector de método de pago: tarjeta, Apple Pay (iOS) o Google Pay (Android).
///   - Tras tap "Recargar", el flujo dispara `Stripe.presentPaymentSheet`
///     (modo demo si no hay clave). Al cerrar, mostramos pantalla de éxito
///     y el saldo se actualizará via WebSocket sin recargar nada.
class RechargeSheet extends ConsumerStatefulWidget {
  const RechargeSheet({required this.cardId, super.key});

  final String cardId;

  @override
  ConsumerState<RechargeSheet> createState() => _RechargeSheetState();
}

class _RechargeSheetState extends ConsumerState<RechargeSheet> {
  static const _presetsCents = <int>[500, 1000, 2000, 5000];
  int _selectedCents = 1000;
  PaymentMethod _method = PaymentMethod.CARD_STRIPE;

  @override
  void initState() {
    super.initState();
    _method = Platform.isIOS ? PaymentMethod.APPLE_PAY : PaymentMethod.GOOGLE_PAY;
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final state = ref.watch(rechargeControllerProvider);
    final formatter = NumberFormat.currency(locale: 'es_ES', symbol: '€', decimalDigits: 2);

    return DraggableScrollableSheet(
      initialChildSize: 0.75,
      minChildSize: 0.5,
      maxChildSize: 0.95,
      expand: false,
      builder: (_, controller) => Padding(
        padding: EdgeInsets.fromLTRB(
          24, 8, 24, 24 + MediaQuery.of(context).viewInsets.bottom,
        ),
        child: ListView(
          controller: controller,
          children: <Widget>[
            Center(
              child: Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: theme.colorScheme.outline,
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
            const SizedBox(height: 16),
            Semantics(
              header: true,
              child: Text('Recarga tu tarjeta', style: theme.textTheme.headlineSmall),
            ),
            const SizedBox(height: 4),
            Text(
              'El saldo se actualiza al instante tras confirmar el pago.',
              style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant),
            ),
            const SizedBox(height: 24),

            if (state is RechargeError) ...<Widget>[
              ErrorBanner(message: state.message, onDismiss: () {
                ref.read(rechargeControllerProvider.notifier).reset();
              }),
              const SizedBox(height: 16),
            ],

            Text('Importe', style: theme.textTheme.titleMedium),
            const SizedBox(height: 12),
            Wrap(
              spacing: 12,
              runSpacing: 12,
              children: _presetsCents.map((cents) {
                final selected = cents == _selectedCents;
                return ChoiceChip(
                  label: Text(formatter.format(cents / 100)),
                  selected: selected,
                  onSelected: (_) => setState(() => _selectedCents = cents),
                );
              }).toList(growable: false),
            ),
            const SizedBox(height: 24),

            Text('Método de pago', style: theme.textTheme.titleMedium),
            const SizedBox(height: 12),
            _MethodTile(
              icon: Icons.credit_card,
              label: 'Tarjeta de crédito / débito',
              selected: _method == PaymentMethod.CARD_STRIPE,
              onTap: () => setState(() => _method = PaymentMethod.CARD_STRIPE),
            ),
            if (Platform.isIOS)
              _MethodTile(
                icon: Icons.apple,
                label: 'Apple Pay',
                selected: _method == PaymentMethod.APPLE_PAY,
                onTap: () => setState(() => _method = PaymentMethod.APPLE_PAY),
              ),
            if (Platform.isAndroid)
              _MethodTile(
                icon: Icons.account_balance_wallet,
                label: 'Google Pay',
                selected: _method == PaymentMethod.GOOGLE_PAY,
                onTap: () => setState(() => _method = PaymentMethod.GOOGLE_PAY),
              ),

            const SizedBox(height: 32),

            switch (state) {
              RechargeAwaitingConfirmation() => const _PendingView(label: 'Procesando pago…'),
              RechargeSucceeded(:final amountCents) => _SuccessView(amountCents: amountCents),
              RechargeCancelled() => _InfoView(
                  icon: Icons.cancel_outlined,
                  message: 'Pago cancelado. Cuando quieras, vuelve a intentarlo.',
                  primaryLabel: 'Reintentar',
                  onPrimary: () => ref.read(rechargeControllerProvider.notifier).reset(),
                ),
              _ => PrimaryButton(
                  label: 'Recargar ${formatter.format(_selectedCents / 100)}',
                  icon: Icons.add_card,
                  isLoading: state is RechargeSubmitting,
                  onPressed: () {
                    ref.read(rechargeControllerProvider.notifier).submit(
                          cardId: widget.cardId,
                          amountCents: _selectedCents,
                          method: _method,
                        );
                  },
                ),
            },
            const SizedBox(height: 16),
            Text(
              'Importe mínimo 1€ · máximo 200€ por recarga.',
              style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }
}

class _MethodTile extends StatelessWidget {
  const _MethodTile({
    required this.icon,
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Semantics(
      button: true,
      selected: selected,
      label: label,
      child: Card(
        margin: const EdgeInsets.symmetric(vertical: 4),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
          side: BorderSide(
            color: selected ? theme.colorScheme.primary : theme.colorScheme.outlineVariant,
            width: selected ? 2 : 1,
          ),
        ),
        child: ListTile(
          leading: Icon(icon, color: selected ? theme.colorScheme.primary : null),
          title: Text(label),
          trailing: Radio<bool>(
            value: true,
            groupValue: selected,
            onChanged: (_) => onTap(),
          ),
          onTap: onTap,
        ),
      ),
    );
  }
}

class _PendingView extends StatelessWidget {
  const _PendingView({required this.label});
  final String label;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: <Widget>[
        const CircularProgressIndicator(),
        const SizedBox(height: 12),
        Text(label, style: Theme.of(context).textTheme.bodyMedium, textAlign: TextAlign.center),
      ],
    );
  }
}

class _SuccessView extends StatelessWidget {
  const _SuccessView({required this.amountCents});

  final int amountCents;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final formatter = NumberFormat.currency(locale: 'es_ES', symbol: '€', decimalDigits: 2);
    return Column(
      children: <Widget>[
        const Icon(Icons.check_circle_outline, size: 72, color: Colors.green),
        const SizedBox(height: 12),
        Text(
          '¡Pago confirmado!',
          style: theme.textTheme.titleLarge,
        ),
        const SizedBox(height: 4),
        Text(
          'Tu recarga de ${formatter.format(amountCents / 100)} se aplicará en unos segundos.',
          textAlign: TextAlign.center,
          style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant),
        ),
        const SizedBox(height: 24),
        OutlinedButton(
          onPressed: () => Navigator.of(context).maybePop(),
          child: const Text('Cerrar'),
        ),
      ],
    );
  }
}

class _InfoView extends StatelessWidget {
  const _InfoView({
    required this.icon,
    required this.message,
    required this.primaryLabel,
    required this.onPrimary,
  });

  final IconData icon;
  final String message;
  final String primaryLabel;
  final VoidCallback onPrimary;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Column(
      children: <Widget>[
        Icon(icon, size: 64, color: theme.colorScheme.onSurfaceVariant),
        const SizedBox(height: 12),
        Text(message, textAlign: TextAlign.center),
        const SizedBox(height: 16),
        FilledButton(onPressed: onPrimary, child: Text(primaryLabel)),
      ],
    );
  }
}
