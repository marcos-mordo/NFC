import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/router.dart';
import '../../core/auth/auth_controller.dart';
import '../../core/auth/auth_state.dart';
import '../../core/nfc/nfc_scan_service.dart';
import '../../core/offline/connectivity_watcher.dart';
import '../../core/realtime/realtime_event.dart';
import '../../core/realtime/realtime_service.dart';
import '../bonuses/presentation/bonuses_screen.dart';
import '../cards/data/cards_repository.dart';
import '../cards/presentation/balance_controller.dart';
import '../cards/presentation/widgets/balance_card_widget.dart';
import '../incidents/presentation/incident_report_screen.dart';
import '../network/presentation/network_screen.dart';
import '../notifications/presentation/notifications_screen.dart';
import '../recharge/presentation/recharge_sheet.dart';
import '../trips/presentation/trips_screen.dart';
import '../virtual_card/presentation/virtual_card_screen.dart';

/// Home post-login con 4 destinos reales (no más placeholders).
///
/// Engancha realtime al primer build. Si llega `trip:boarded` mostramos
/// un SnackBar — UX clave para confirmar que el viaje se cobró.
class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  int _index = 0;

  @override
  void initState() {
    super.initState();
    // Forzar la conexión WebSocket al entrar en home
    ref.read(_realtimeBootstrapProvider);
  }

  @override
  Widget build(BuildContext context) {
    // Escuchar eventos realtime para feedback in-app
    ref.listen<AsyncValue<RealtimeEvent>>(_realtimeStreamProvider, (_, next) {
      next.whenData((event) {
        switch (event) {
          case RealtimeTripBoarded(:final fareCents, :final newBalanceCents):
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text(
                  'Viaje cobrado: ${(fareCents / 100).toStringAsFixed(2)} €  ·  Saldo: ${(newBalanceCents / 100).toStringAsFixed(2)} €',
                ),
                behavior: SnackBarBehavior.floating,
              ),
            );
          case RealtimeNotificationNew(:final title):
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text(title), behavior: SnackBarBehavior.floating),
            );
          case RealtimeBalanceUpdated():
          case RealtimeConnectionState():
            break;
        }
      });
    });

    final destinations = <Widget>[
      const _MainTab(),
      const TripsScreen(),
      const NetworkScreen(),
      _ProfileTab(onLogout: _logout),
    ];

    return Scaffold(
      appBar: AppBar(
        title: const Text('NFC Transporte'),
        actions: <Widget>[
          IconButton(
            icon: const Icon(Icons.notifications_outlined),
            tooltip: 'Notificaciones',
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(builder: (_) => const NotificationsScreen()),
            ),
          ),
        ],
      ),
      body: IndexedStack(index: _index, children: destinations),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (i) => setState(() => _index = i),
        destinations: const <NavigationDestination>[
          NavigationDestination(icon: Icon(Icons.credit_card_outlined), selectedIcon: Icon(Icons.credit_card), label: 'Inicio'),
          NavigationDestination(icon: Icon(Icons.history), label: 'Viajes'),
          NavigationDestination(icon: Icon(Icons.map_outlined), selectedIcon: Icon(Icons.map), label: 'Líneas'),
          NavigationDestination(icon: Icon(Icons.person_outline), selectedIcon: Icon(Icons.person), label: 'Perfil'),
        ],
      ),
    );
  }

  Future<void> _logout() async {
    await ref.read(authControllerProvider.notifier).logout();
    await ref.read(realtimeServiceProvider).disconnect();
    if (mounted) context.go(Routes.login);
  }
}

// -------- Tab principal con saldo + tarjeta virtual + acciones --------

class _MainTab extends ConsumerWidget {
  const _MainTab();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final balance = ref.watch(balanceControllerProvider);
    final cardId = balance is BalanceLoaded ? balance.card.id : null;

    return RefreshIndicator(
      onRefresh: () => ref.read(balanceControllerProvider.notifier).refresh(),
      child: ListView(
        padding: const EdgeInsets.all(16),
        physics: const AlwaysScrollableScrollPhysics(),
        children: <Widget>[
          const _OfflineBanner(),
          BalanceCardWidget(
            onTopUp: cardId == null ? null : () => _openRechargeSheet(context, cardId),
          ),
          const SizedBox(height: 24),
          Text('Acciones rápidas', style: theme.textTheme.titleMedium),
          const SizedBox(height: 12),
          _ActionGrid(
            items: <_QuickAction>[
              _QuickAction(
                icon: Icons.qr_code_2,
                label: 'Tarjeta virtual',
                color: theme.colorScheme.primary,
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(builder: (_) => const VirtualCardScreen()),
                ),
              ),
              _QuickAction(
                icon: Icons.nfc,
                label: 'Escanear NFC',
                color: theme.colorScheme.secondary,
                onTap: () => _scanNfc(context, ref),
              ),
              _QuickAction(
                icon: Icons.add_card,
                label: 'Recargar',
                color: theme.colorScheme.tertiary,
                onTap: cardId == null ? null : () => _openRechargeSheet(context, cardId),
              ),
              _QuickAction(
                icon: Icons.confirmation_number,
                label: 'Bonos',
                color: theme.colorScheme.primary,
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(builder: (_) => const BonusesScreen()),
                ),
              ),
              _QuickAction(
                icon: Icons.support_agent,
                label: 'Soporte',
                color: theme.colorScheme.error,
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(builder: (_) => const IncidentReportScreen()),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  void _openRechargeSheet(BuildContext context, String cardId) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Theme.of(context).colorScheme.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) => RechargeSheet(cardId: cardId),
    );
  }

  Future<void> _scanNfc(BuildContext context, WidgetRef ref) async {
    final messenger = ScaffoldMessenger.of(context);
    final nav = Navigator.of(context);

    unawaited(_runNfcScan(messenger, nav, ref));

    await showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => AlertDialog(
        title: const Text('Acerca tu tarjeta'),
        content: const Column(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            Icon(Icons.contactless, size: 64),
            SizedBox(height: 12),
            Text('Acerca tu tarjeta NFC a la parte trasera del móvil.'),
          ],
        ),
        actions: <Widget>[
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Cancelar'),
          ),
        ],
      ),
    );
  }

  Future<void> _runNfcScan(ScaffoldMessengerState messenger, NavigatorState nav, WidgetRef ref) async {
    try {
      final uid = await ref.read(nfcScanServiceProvider).readUid();
      if (uid == null) return;
      final card = await ref.read(cardsRepositoryProvider).scanUid(uid);
      if (nav.canPop()) nav.pop();
      messenger.showSnackBar(SnackBar(
        content: Text('Tarjeta detectada: ${card.alias ?? card.uid}'),
      ));
      await ref.read(balanceControllerProvider.notifier).refresh();
    } catch (e) {
      if (nav.canPop()) nav.pop();
      messenger.showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }
}

class _QuickAction {
  const _QuickAction({required this.icon, required this.label, required this.color, this.onTap});

  final IconData icon;
  final String label;
  final Color color;
  final VoidCallback? onTap;
}

class _ActionGrid extends StatelessWidget {
  const _ActionGrid({required this.items});

  final List<_QuickAction> items;

  @override
  Widget build(BuildContext context) {
    return GridView.count(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      crossAxisCount: 2,
      childAspectRatio: 1.6,
      mainAxisSpacing: 12,
      crossAxisSpacing: 12,
      children: items.map((a) {
        return Card(
          child: InkWell(
            onTap: a.onTap,
            borderRadius: BorderRadius.circular(16),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: <Widget>[
                Icon(a.icon, size: 32, color: a.color),
                const SizedBox(height: 8),
                Text(a.label, style: const TextStyle(fontWeight: FontWeight.w600)),
              ],
            ),
          ),
        );
      }).toList(growable: false),
    );
  }
}

// -------- Perfil --------

class _ProfileTab extends ConsumerWidget {
  const _ProfileTab({required this.onLogout});

  final VoidCallback onLogout;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final auth = ref.watch(authControllerProvider);
    final email = auth is AuthAuthenticated ? auth.email : '';

    return ListView(
      padding: const EdgeInsets.all(16),
      children: <Widget>[
        Card(
          child: Padding(
            padding: const EdgeInsets.all(20),
            child: Row(
              children: <Widget>[
                CircleAvatar(
                  radius: 28,
                  backgroundColor: theme.colorScheme.primaryContainer,
                  child: Icon(Icons.person, color: theme.colorScheme.onPrimaryContainer, size: 32),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Text('Mi cuenta', style: theme.textTheme.titleMedium),
                      Text(
                        email,
                        style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        _SettingsTile(
          icon: Icons.support_agent,
          title: 'Reportar incidencia',
          subtitle: 'Soporte técnico',
          onTap: () => Navigator.of(context).push(
            MaterialPageRoute<void>(builder: (_) => const IncidentReportScreen()),
          ),
        ),
        const _SettingsTile(icon: Icons.lock_outline, title: 'Cambiar contraseña'),
        const _SettingsTile(icon: Icons.privacy_tip_outlined, title: 'Privacidad y datos (RGPD)'),
        const SizedBox(height: 24),
        OutlinedButton.icon(
          icon: const Icon(Icons.logout),
          label: const Text('Cerrar sesión'),
          onPressed: onLogout,
        ),
      ],
    );
  }
}

class _SettingsTile extends StatelessWidget {
  const _SettingsTile({required this.icon, required this.title, this.subtitle, this.onTap});

  final IconData icon;
  final String title;
  final String? subtitle;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsets.symmetric(vertical: 4),
      child: ListTile(
        leading: Icon(icon),
        title: Text(title),
        subtitle: subtitle != null ? Text(subtitle!) : null,
        trailing: const Icon(Icons.chevron_right),
        onTap: onTap ??
            () => ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text('$title — próximamente')),
                ),
      ),
    );
  }
}

// -------- Realtime providers internos --------

final _realtimeStreamProvider = StreamProvider.autoDispose<RealtimeEvent>((ref) {
  return ref.watch(realtimeServiceProvider).events;
});

final _realtimeBootstrapProvider = FutureProvider.autoDispose<void>((ref) async {
  await ref.watch(realtimeServiceProvider).connect();
});

class _OfflineBanner extends ConsumerWidget {
  const _OfflineBanner();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final connectivity = ref.watch(connectivityProvider);
    final isOffline = connectivity.maybeWhen(
      data: (v) => v == AppConnectivity.offline,
      orElse: () => false,
    );
    if (!isOffline) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Material(
        color: Theme.of(context).colorScheme.tertiaryContainer,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Row(
            children: <Widget>[
              Icon(Icons.wifi_off, color: Theme.of(context).colorScheme.onTertiaryContainer),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  'Sin conexión. Muestras el último saldo conocido — algunos cambios pueden no estar reflejados.',
                  style: TextStyle(color: Theme.of(context).colorScheme.onTertiaryContainer),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
