import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../../core/theme.dart';
import 'boarding_controller.dart';

/// Pantalla principal del validador. Diseñada para terminales táctiles
/// 7-10". Cuatro estados, transición animada.
class BoardingScreen extends ConsumerStatefulWidget {
  const BoardingScreen({super.key});

  @override
  ConsumerState<BoardingScreen> createState() => _BoardingScreenState();
}

class _BoardingScreenState extends ConsumerState<BoardingScreen> {
  bool _scannerVisible = false;
  late final MobileScannerController _scanner;

  @override
  void initState() {
    super.initState();
    _scanner = MobileScannerController(formats: const <BarcodeFormat>[BarcodeFormat.qrCode]);
  }

  @override
  void dispose() {
    _scanner.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(boardingControllerProvider);

    // Al transicionar a estado no-idle, ocultar el scanner para que el
    // pasajero vea el feedback grande.
    ref.listen<BoardingUiState>(boardingControllerProvider, (_, next) {
      if (next is! BoardingIdle && _scannerVisible) {
        setState(() => _scannerVisible = false);
      }
    });

    return Scaffold(
      body: AnimatedSwitcher(
        duration: const Duration(milliseconds: 250),
        child: _buildState(state),
      ),
    );
  }

  Widget _buildState(BoardingUiState state) {
    switch (state) {
      case BoardingIdle():
        return _scannerVisible ? _scannerView() : _idleView();
      case BoardingProcessing():
        return const _ProcessingView();
      case BoardingAllow(:final fareCents, :final newBalanceCents, :final fraudScore, :final queuedOffline):
        return _AllowView(
          fareCents: fareCents,
          newBalanceCents: newBalanceCents,
          fraudScore: fraudScore,
          queuedOffline: queuedOffline,
        );
      case BoardingDeny(:final reason):
        return _DenyView(reason: reason);
    }
  }

  Widget _idleView() {
    return Container(
      key: const ValueKey('idle'),
      color: ValidatorColors.idle,
      width: double.infinity,
      child: SafeArea(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: <Widget>[
            const Icon(Icons.contactless, size: 220, color: Colors.white),
            const SizedBox(height: 24),
            Text(
              'Acerca tu tarjeta',
              style: Theme.of(context).textTheme.displayMedium?.copyWith(color: Colors.white),
            ),
            const SizedBox(height: 8),
            Text(
              'o móvil con NFC / QR',
              style: Theme.of(context).textTheme.headlineLarge?.copyWith(color: Colors.white70),
            ),
            const SizedBox(height: 48),
            ElevatedButton.icon(
              icon: const Icon(Icons.qr_code_scanner, size: 32),
              label: const Text('Escanear QR', style: TextStyle(fontSize: 22)),
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.white,
                foregroundColor: ValidatorColors.idle,
                padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
              ),
              onPressed: () => setState(() => _scannerVisible = true),
            ),
          ],
        ),
      ),
    );
  }

  Widget _scannerView() {
    return Container(
      key: const ValueKey('scanner'),
      color: Colors.black,
      child: SafeArea(
        child: Column(
          children: <Widget>[
            Padding(
              padding: const EdgeInsets.all(8),
              child: Align(
                alignment: Alignment.topLeft,
                child: IconButton(
                  icon: const Icon(Icons.close, color: Colors.white, size: 32),
                  onPressed: () => setState(() => _scannerVisible = false),
                ),
              ),
            ),
            Expanded(
              child: MobileScanner(
                controller: _scanner,
                onDetect: (cap) {
                  for (final code in cap.barcodes) {
                    final raw = code.rawValue;
                    if (raw != null && raw.isNotEmpty) {
                      ref.read(boardingControllerProvider.notifier).processVirtualToken(raw);
                      return;
                    }
                  }
                },
              ),
            ),
            const Padding(
              padding: EdgeInsets.all(16),
              child: Text(
                'Apunta al código QR del móvil',
                style: TextStyle(color: Colors.white, fontSize: 20),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ProcessingView extends StatelessWidget {
  const _ProcessingView();

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const ValueKey('processing'),
      color: ValidatorColors.idle,
      child: const Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: <Widget>[
            SizedBox(
              width: 80,
              height: 80,
              child: CircularProgressIndicator(color: Colors.white, strokeWidth: 6),
            ),
            SizedBox(height: 24),
            Text(
              'Validando…',
              style: TextStyle(color: Colors.white, fontSize: 32, fontWeight: FontWeight.w700),
            ),
          ],
        ),
      ),
    );
  }
}

class _AllowView extends StatelessWidget {
  const _AllowView({
    required this.fareCents,
    required this.newBalanceCents,
    required this.fraudScore,
    required this.queuedOffline,
  });

  final int fareCents;
  final int? newBalanceCents;
  final int fraudScore;
  final bool queuedOffline;

  @override
  Widget build(BuildContext context) {
    final formatter = NumberFormat.currency(locale: 'es_ES', symbol: '€', decimalDigits: 2);
    final color = queuedOffline ? ValidatorColors.warning : ValidatorColors.allow;
    return Container(
      key: const ValueKey('allow'),
      color: color,
      width: double.infinity,
      child: SafeArea(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: <Widget>[
            Icon(queuedOffline ? Icons.cloud_off : Icons.check_circle, size: 240, color: Colors.white),
            const SizedBox(height: 24),
            Text(
              queuedOffline ? 'OK (sin red)' : 'Adelante',
              style: Theme.of(context).textTheme.displayLarge?.copyWith(color: Colors.white),
            ),
            const SizedBox(height: 24),
            if (fareCents > 0) ...<Widget>[
              Text(
                '${formatter.format(fareCents / 100)} cobrados',
                style: Theme.of(context).textTheme.headlineLarge?.copyWith(color: Colors.white),
              ),
              const SizedBox(height: 8),
              if (newBalanceCents != null)
                Text(
                  'Saldo: ${formatter.format(newBalanceCents! / 100)}',
                  style: Theme.of(context).textTheme.titleLarge?.copyWith(color: Colors.white70),
                ),
              if (fraudScore >= 50) ...<Widget>[
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                  decoration: BoxDecoration(
                    color: Colors.black26,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[
                      const Icon(Icons.warning_amber, color: Colors.white),
                      const SizedBox(width: 8),
                      Text(
                        'Anomalía detectada',
                        style: Theme.of(context).textTheme.titleLarge?.copyWith(color: Colors.white),
                      ),
                    ],
                  ),
                ),
              ],
            ],
            if (queuedOffline) ...<Widget>[
              const SizedBox(height: 12),
              const Text(
                'Se cobrará al recuperar conexión',
                style: TextStyle(color: Colors.white70, fontSize: 18),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _DenyView extends StatelessWidget {
  const _DenyView({required this.reason});

  final String reason;

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const ValueKey('deny'),
      color: ValidatorColors.deny,
      width: double.infinity,
      child: SafeArea(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: <Widget>[
            const Icon(Icons.cancel, size: 240, color: Colors.white),
            const SizedBox(height: 24),
            Text(
              'No autorizado',
              style: Theme.of(context).textTheme.displayLarge?.copyWith(color: Colors.white),
            ),
            const SizedBox(height: 12),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 32),
              child: Text(
                reason,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.headlineLarge?.copyWith(color: Colors.white70),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
