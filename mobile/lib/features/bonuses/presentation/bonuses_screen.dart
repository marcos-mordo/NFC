import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../core/api/api_exception.dart';
import '../../cards/presentation/balance_controller.dart';
import '../data/bonuses_repository.dart';

final farePlansProvider = FutureProvider.autoDispose<List<FarePlanDto>>((ref) {
  return ref.watch(bonusesRepositoryProvider).listPlans();
});

final myBonusesProvider = FutureProvider.autoDispose<List<BonusPurchaseDto>>((ref) {
  return ref.watch(bonusesRepositoryProvider).listMine();
});

class BonusesScreen extends ConsumerWidget {
  const BonusesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final plans = ref.watch(farePlansProvider);
    final mine = ref.watch(myBonusesProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('Bonos')),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(farePlansProvider);
          ref.invalidate(myBonusesProvider);
        },
        child: ListView(
          padding: const EdgeInsets.all(16),
          physics: const AlwaysScrollableScrollPhysics(),
          children: <Widget>[
            Text('Mis bonos activos', style: theme.textTheme.titleMedium),
            const SizedBox(height: 8),
            mine.when(
              loading: () => const Padding(
                padding: EdgeInsets.all(16),
                child: LinearProgressIndicator(),
              ),
              error: (e, _) => Text(e.toString()),
              data: (list) {
                if (list.isEmpty) {
                  return Card(
                    child: ListTile(
                      leading: Icon(Icons.info_outline, color: theme.colorScheme.outline),
                      title: const Text('No tienes bonos activos'),
                      subtitle: const Text('Compra uno abajo para empezar'),
                    ),
                  );
                }
                return Column(children: list.map(_ActiveBonusCard.new).toList(growable: false));
              },
            ),
            const SizedBox(height: 24),
            Text('Catálogo', style: theme.textTheme.titleMedium),
            const SizedBox(height: 8),
            plans.when(
              loading: () => const Padding(padding: EdgeInsets.all(16), child: LinearProgressIndicator()),
              error: (e, _) => Text(e.toString()),
              data: (list) {
                return Column(
                  children: list.map((p) => _PlanCard(plan: p)).toList(growable: false),
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}

class _ActiveBonusCard extends StatelessWidget {
  const _ActiveBonusCard(this.bonus);

  final BonusPurchaseDto bonus;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final dateFmt = DateFormat('dd MMM yyyy', 'es_ES');
    return Card(
      color: theme.colorScheme.primaryContainer,
      child: ListTile(
        leading: Icon(Icons.confirmation_number, color: theme.colorScheme.onPrimaryContainer),
        title: Text(
          bonus.farePlanName,
          style: TextStyle(fontWeight: FontWeight.w700, color: theme.colorScheme.onPrimaryContainer),
        ),
        subtitle: Text(
          [
            if (bonus.tripsRemaining != null) '${bonus.tripsRemaining} viajes restantes',
            if (bonus.validUntil != null) 'Hasta ${dateFmt.format(bonus.validUntil!.toLocal())}',
          ].join(' · '),
          style: TextStyle(color: theme.colorScheme.onPrimaryContainer),
        ),
      ),
    );
  }
}

class _PlanCard extends ConsumerWidget {
  const _PlanCard({required this.plan});

  final FarePlanDto plan;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final formatter = NumberFormat.currency(locale: 'es_ES', symbol: '€', decimalDigits: 2);
    final balance = ref.watch(balanceControllerProvider);
    final cardId = balance is BalanceLoaded ? balance.card.id : null;

    return Card(
      child: ListTile(
        title: Text(plan.name, style: const TextStyle(fontWeight: FontWeight.w600)),
        subtitle: plan.description != null ? Text(plan.description!) : null,
        trailing: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.end,
          children: <Widget>[
            Text(formatter.format(plan.priceCents / 100),
                style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
            const SizedBox(height: 4),
            FilledButton(
              onPressed: cardId == null
                  ? null
                  : () => _buy(context, ref, cardId, plan.code),
              child: const Text('Comprar'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _buy(BuildContext context, WidgetRef ref, String cardId, String code) async {
    final messenger = ScaffoldMessenger.of(context);
    try {
      final newBalance = await ref.read(bonusesRepositoryProvider).buy(
            cardId: cardId,
            farePlanCode: code,
          );
      messenger.showSnackBar(SnackBar(
        content: Text('Bono comprado. Saldo restante: ${(newBalance / 100).toStringAsFixed(2)} €'),
      ));
      ref.invalidate(myBonusesProvider);
      await ref.read(balanceControllerProvider.notifier).refresh();
    } on ApiException catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(e.userMessage)));
    }
  }
}
