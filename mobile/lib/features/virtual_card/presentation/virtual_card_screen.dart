import 'dart:async';
import 'dart:io' show Platform;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:qr_flutter/qr_flutter.dart';

import 'virtual_card_controller.dart';

/// Pantalla de la tarjeta virtual.
///
/// Sobre el QR:
///   - En **iOS** es el método principal (Apple no permite HCE).
///   - En **Android** se muestra también — sirve de fallback si el validador
///     no detecta NFC (saca el móvil con la pantalla del QR en alto).
///
/// Sobre el HCE:
///   - Solo Android. La emulación corre en `HceCardService` nativo. La UI
///     muestra una guía visual al usuario ("acerca el móvil al validador").
class VirtualCardScreen extends ConsumerStatefulWidget {
  const VirtualCardScreen({super.key});

  @override
  ConsumerState<VirtualCardScreen> createState() => _VirtualCardScreenState();
}

class _VirtualCardScreenState extends ConsumerState<VirtualCardScreen> {
  Timer? _ticker;
  Duration _remaining = Duration.zero;

  @override
  void initState() {
    super.initState();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      final st = ref.read(virtualCardControllerProvider);
      if (st is VirtualCardActive) {
        setState(() => _remaining = st.expiresAt.difference(DateTime.now()));
      }
    });
  }

  @override
  void dispose() {
    _ticker?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final state = ref.watch(virtualCardControllerProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Mi tarjeta'),
        actions: <Widget>[
          IconButton(
            tooltip: 'Renovar ahora',
            icon: const Icon(Icons.refresh),
            onPressed: () => ref.read(virtualCardControllerProvider.notifier).start(),
          ),
        ],
      ),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: switch (state) {
            VirtualCardLoading() => const _LoadingState(),
            VirtualCardError(message: final m) => _ErrorState(message: m, onRetry: () {
                ref.read(virtualCardControllerProvider.notifier).start();
              }),
            VirtualCardActive(:final token, :final ttlSeconds) =>
              _ActiveCard(token: token, ttl: ttlSeconds, remaining: _remaining, theme: theme),
          },
        ),
      ),
    );
  }
}

class _LoadingState extends StatelessWidget {
  const _LoadingState();

  @override
  Widget build(BuildContext context) {
    return const Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: <Widget>[
          CircularProgressIndicator(),
          SizedBox(height: 16),
          Text('Preparando tu tarjeta…'),
        ],
      ),
    );
  }
}

class _ErrorState extends StatelessWidget {
  const _ErrorState({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: <Widget>[
          const Icon(Icons.error_outline, size: 64, color: Colors.redAccent),
          const SizedBox(height: 16),
          Text(message, textAlign: TextAlign.center),
          const SizedBox(height: 24),
          FilledButton.icon(
            onPressed: onRetry,
            icon: const Icon(Icons.refresh),
            label: const Text('Reintentar'),
          ),
        ],
      ),
    );
  }
}

class _ActiveCard extends StatelessWidget {
  const _ActiveCard({
    required this.token,
    required this.ttl,
    required this.remaining,
    required this.theme,
  });

  final String token;
  final int ttl;
  final Duration remaining;
  final ThemeData theme;

  @override
  Widget build(BuildContext context) {
    final progress = remaining.inSeconds <= 0 ? 0.0 : (remaining.inSeconds / ttl).clamp(0.0, 1.0);
    final urgent = remaining.inSeconds <= 10;

    return Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: <Widget>[
        if (Platform.isAndroid) _hceHint(theme),
        const SizedBox(height: 16),
        AspectRatio(
          aspectRatio: 1,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 300),
            decoration: BoxDecoration(
              color: theme.colorScheme.surface,
              borderRadius: BorderRadius.circular(24),
              boxShadow: <BoxShadow>[
                BoxShadow(
                  color: theme.colorScheme.primary.withValues(alpha: urgent ? 0.05 : 0.18),
                  blurRadius: urgent ? 8 : 24,
                  spreadRadius: urgent ? 0 : 2,
                ),
              ],
              border: Border.all(
                color: urgent ? theme.colorScheme.error : theme.colorScheme.primary.withValues(alpha: 0.3),
                width: urgent ? 2 : 1,
              ),
            ),
            padding: const EdgeInsets.all(20),
            child: QrImageView(
              data: token,
              version: QrVersions.auto,
              backgroundColor: Colors.white,
              eyeStyle: QrEyeStyle(
                eyeShape: QrEyeShape.square,
                color: theme.colorScheme.primary,
              ),
              dataModuleStyle: QrDataModuleStyle(
                dataModuleShape: QrDataModuleShape.square,
                color: Colors.black87,
              ),
              errorCorrectionLevel: QrErrorCorrectLevel.M,
            ),
          ),
        ),
        const SizedBox(height: 24),
        Text('Acerca este código al validador del bus', style: theme.textTheme.titleMedium),
        const SizedBox(height: 24),
        _CountdownBar(progress: progress, remaining: remaining, urgent: urgent),
        const SizedBox(height: 8),
        Text(
          urgent
              ? 'Generando nuevo código…'
              : 'Caduca en ${remaining.inSeconds}s — se renueva automáticamente',
          style: theme.textTheme.bodySmall?.copyWith(
            color: urgent ? theme.colorScheme.error : theme.colorScheme.onSurfaceVariant,
          ),
        ),
      ],
    );
  }

  Widget _hceHint(ThemeData theme) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: theme.colorScheme.tertiaryContainer,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: <Widget>[
          Icon(Icons.nfc, color: theme.colorScheme.onTertiaryContainer),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              'Tu móvil también es NFC: acércalo al validador en vez de mostrar el QR.',
              style: theme.textTheme.bodySmall?.copyWith(
                color: theme.colorScheme.onTertiaryContainer,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _CountdownBar extends StatelessWidget {
  const _CountdownBar({required this.progress, required this.remaining, required this.urgent});

  final double progress;
  final Duration remaining;
  final bool urgent;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ClipRRect(
      borderRadius: BorderRadius.circular(8),
      child: LinearProgressIndicator(
        value: progress,
        minHeight: 6,
        backgroundColor: theme.colorScheme.surfaceContainerHighest,
        color: urgent ? theme.colorScheme.error : theme.colorScheme.primary,
      ),
    );
  }
}
