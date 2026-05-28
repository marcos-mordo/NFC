import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../balance_controller.dart';

/// Tarjeta visual del saldo. Diseño tipo "card bancaria" con gradiente.
/// El número de saldo anima con [TweenAnimationBuilder] cuando llega un
/// update por WebSocket — feedback claro al usuario.
class BalanceCardWidget extends ConsumerStatefulWidget {
  const BalanceCardWidget({this.onTopUp, super.key});

  final VoidCallback? onTopUp;

  @override
  ConsumerState<BalanceCardWidget> createState() => _BalanceCardWidgetState();
}

class _BalanceCardWidgetState extends ConsumerState<BalanceCardWidget> {
  int _previousCents = 0;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final state = ref.watch(balanceControllerProvider);
    final formatter = NumberFormat.currency(locale: 'es_ES', symbol: '€', decimalDigits: 2);

    return Card(
      clipBehavior: Clip.antiAlias,
      child: Container(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: <Color>[
              theme.colorScheme.primary,
              theme.colorScheme.primary.withValues(alpha: 0.7),
              theme.colorScheme.secondary,
            ],
          ),
        ),
        padding: const EdgeInsets.all(20),
        child: switch (state) {
          BalanceLoading() => _content(
              theme: theme,
              title: 'Cargando…',
              amount: const SizedBox(
                height: 36,
                child: Center(child: CircularProgressIndicator(color: Colors.white)),
              ),
            ),
          BalanceError(:final message) => _content(
              theme: theme,
              title: 'Error',
              amount: Text(
                message,
                style: theme.textTheme.bodyMedium?.copyWith(color: Colors.white),
              ),
              showActions: false,
            ),
          BalanceEmpty() => _content(
              theme: theme,
              title: 'Sin tarjeta',
              amount: const Text(
                'Aún no tienes tarjeta asignada',
                style: TextStyle(color: Colors.white70),
              ),
              showActions: false,
            ),
          BalanceLoaded(:final card, :final amountCents) => () {
              final amount = formatter.format(amountCents / 100);
              final widget = _content(
                theme: theme,
                title: card.alias ?? 'Tarjeta de transporte',
                subtitle: card.uid != null ? _maskUid(card.uid!) : null,
                amount: TweenAnimationBuilder<double>(
                  tween: Tween<double>(begin: _previousCents.toDouble(), end: amountCents.toDouble()),
                  duration: const Duration(milliseconds: 600),
                  curve: Curves.easeOutCubic,
                  builder: (_, value, __) {
                    return Text(
                      formatter.format(value / 100),
                      style: theme.textTheme.displaySmall?.copyWith(
                        color: Colors.white,
                        fontWeight: FontWeight.w800,
                      ),
                    );
                  },
                ),
              );
              _previousCents = amountCents;
              return widget;
            }(),
        },
      ),
    );
  }

  Widget _content({
    required ThemeData theme,
    required String title,
    String? subtitle,
    required Widget amount,
    bool showActions = true,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: <Widget>[
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Text(title, style: const TextStyle(color: Colors.white70, fontSize: 14)),
                if (subtitle != null)
                  Text(subtitle, style: const TextStyle(color: Colors.white54, fontSize: 12, fontFamily: 'monospace')),
              ],
            ),
            const Icon(Icons.contactless, color: Colors.white70, size: 28),
          ],
        ),
        const SizedBox(height: 24),
        const Text('Saldo disponible', style: TextStyle(color: Colors.white70, fontSize: 13)),
        const SizedBox(height: 4),
        amount,
        const SizedBox(height: 20),
        if (showActions)
          Row(
            children: <Widget>[
              Expanded(
                child: FilledButton.tonalIcon(
                  onPressed: widget.onTopUp,
                  icon: const Icon(Icons.add_card),
                  label: const Text('Recargar'),
                ),
              ),
            ],
          ),
      ],
    );
  }

  String _maskUid(String uid) {
    if (uid.length <= 6) return uid;
    return '${uid.substring(0, 4)}••••${uid.substring(uid.length - 2)}';
  }
}
