import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../../core/api_client.dart';
import '../../core/session.dart';
import '../../core/storage.dart';
import '../../core/validator_repository.dart';

/// Onboarding del validador.
///
/// Dos entradas para el token de servicio:
///  1. **QR de provisioning** — el admin genera un QR con `{token: "...", serial: "VAL-EPS-0001"}`
///     desde el panel y se lo enseña al instalador.
///  2. **Manual** — el instalador teclea token + serial.
///
/// Tras guardar, lanzamos un test contra `/validators/config` para asegurar
/// que el token es válido antes de continuar.
class OnboardingScreen extends ConsumerStatefulWidget {
  const OnboardingScreen({super.key});

  @override
  ConsumerState<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends ConsumerState<OnboardingScreen> {
  final _scannerController = MobileScannerController();
  bool _useManual = false;
  bool _busy = false;
  String? _error;
  final _tokenCtrl = TextEditingController();
  final _serialCtrl = TextEditingController();

  @override
  void dispose() {
    _scannerController.dispose();
    _tokenCtrl.dispose();
    _serialCtrl.dispose();
    super.dispose();
  }

  Future<void> _commit({required String token, required String serial}) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    final storage = ref.read(validatorStorageProvider);
    await storage.writeToken(token);
    await storage.writeSerial(serial);

    // Refrescar el cliente para que recoja el nuevo token y test config
    ref.invalidate(validatorApiClientProvider);
    try {
      final cfg = await ref.read(validatorRepositoryProvider).getConfig();
      // ignore: avoid_print
      print('Validador configurado: ${cfg.serialNumber} (line=${cfg.lineId})');
      ref.invalidate(serviceTokenProvider);
    } catch (e) {
      await storage.clear();
      setState(() => _error = 'Token rechazado por el servidor: $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _onScan(BarcodeCapture cap) {
    if (_busy) return;
    for (final code in cap.barcodes) {
      final raw = code.rawValue;
      if (raw == null) continue;
      // Esperamos formato JSON `{"token":"...","serial":"VAL-EPS-0001"}`
      // o `token:serial` para compatibilidad con onboarding manual.
      String? token;
      String? serial;
      if (raw.startsWith('{')) {
        try {
          final clean = raw.replaceAll(RegExp(r'\s+'), '');
          final tokenIdx = clean.indexOf('"token":"');
          final serialIdx = clean.indexOf('"serial":"');
          if (tokenIdx >= 0) {
            final start = tokenIdx + '"token":"'.length;
            final end = clean.indexOf('"', start);
            token = clean.substring(start, end);
          }
          if (serialIdx >= 0) {
            final start = serialIdx + '"serial":"'.length;
            final end = clean.indexOf('"', start);
            serial = clean.substring(start, end);
          }
        } catch (_) {/* fallthrough */}
      } else if (raw.contains(':')) {
        final parts = raw.split(':');
        if (parts.length == 2) {
          token = parts[0];
          serial = parts[1];
        }
      }
      if (token != null && serial != null) {
        _commit(token: token, serial: serial);
        return;
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              const SizedBox(height: 16),
              Text(
                'Configura este validador',
                style: Theme.of(context).textTheme.headlineLarge,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 8),
              Text(
                _useManual
                    ? 'Introduce el token de servicio y el número de serie'
                    : 'Escanea el QR de provisioning generado en el panel admin',
                style: Theme.of(context).textTheme.bodyLarge,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 24),
              if (_error != null)
                Container(
                  padding: const EdgeInsets.all(12),
                  margin: const EdgeInsets.only(bottom: 16),
                  decoration: BoxDecoration(
                    color: Colors.red.withValues(alpha: 0.2),
                    border: Border.all(color: Colors.red),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(_error!, style: const TextStyle(color: Colors.red)),
                ),
              Expanded(
                child: _useManual
                    ? _ManualForm(
                        tokenCtrl: _tokenCtrl,
                        serialCtrl: _serialCtrl,
                        onSubmit: () => _commit(
                          token: _tokenCtrl.text.trim(),
                          serial: _serialCtrl.text.trim(),
                        ),
                        busy: _busy,
                      )
                    : ClipRRect(
                        borderRadius: BorderRadius.circular(16),
                        child: MobileScanner(controller: _scannerController, onDetect: _onScan),
                      ),
              ),
              const SizedBox(height: 16),
              TextButton(
                onPressed: () => setState(() => _useManual = !_useManual),
                child: Text(
                  _useManual ? 'Escanear QR en su lugar' : 'Introducir manualmente',
                  style: const TextStyle(fontSize: 18),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ManualForm extends StatelessWidget {
  const _ManualForm({
    required this.tokenCtrl,
    required this.serialCtrl,
    required this.onSubmit,
    required this.busy,
  });

  final TextEditingController tokenCtrl;
  final TextEditingController serialCtrl;
  final VoidCallback onSubmit;
  final bool busy;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: <Widget>[
        TextField(
          controller: serialCtrl,
          decoration: const InputDecoration(
            labelText: 'Número de serie del validador',
            hintText: 'VAL-EPS-0001',
            border: OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 16),
        TextField(
          controller: tokenCtrl,
          decoration: const InputDecoration(
            labelText: 'Token de servicio',
            border: OutlineInputBorder(),
          ),
          obscureText: true,
        ),
        const SizedBox(height: 24),
        FilledButton(
          onPressed: busy ? null : onSubmit,
          style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(56)),
          child: busy
              ? const SizedBox(height: 28, width: 28, child: CircularProgressIndicator())
              : const Text('Validar y guardar', style: TextStyle(fontSize: 20)),
        ),
      ],
    );
  }
}
