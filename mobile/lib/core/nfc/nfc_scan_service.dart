import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:nfc_manager/nfc_manager.dart';

/// Servicio para leer **UID** de tarjetas físicas NFC.
///
/// Limitaciones reales (documentadas):
///   - iOS: `NfcManager` solo permite **lectura** (no HCE).
///   - Android: lectura sin restricciones.
///   - Sin claves del operador, NO podemos descifrar sectores MIFARE — solo
///     el UID que es libre.
///
/// El UID se normaliza a hex mayúsculas para coincidir con la BD del backend.
class NfcScanService {
  Future<bool> isAvailable() async => NfcManager.instance.isAvailable();

  /// Inicia una sesión y devuelve el UID leído. La sesión se cierra al detectar
  /// el primer tag o al pasar [timeout].
  Future<String?> readUid({Duration timeout = const Duration(seconds: 20)}) async {
    if (!await NfcManager.instance.isAvailable()) {
      throw const NfcUnavailable();
    }

    String? uid;
    final completer = NfcManager.instance;

    await completer.startSession(
      pollingOptions: <NfcPollingOption>{
        NfcPollingOption.iso14443,
        NfcPollingOption.iso15693,
      },
      onDiscovered: (tag) async {
        final identifier = _extractUid(tag);
        if (identifier != null) {
          uid = identifier.toUpperCase();
          await completer.stopSession();
        }
      },
    );

    // Esperar a que stopSession se complete (uid actualizado)
    final start = DateTime.now();
    while (uid == null && DateTime.now().difference(start) < timeout) {
      await Future<void>.delayed(const Duration(milliseconds: 100));
    }

    if (uid == null) {
      await completer.stopSession();
      throw const NfcTimeout();
    }
    return uid;
  }

  String? _extractUid(NfcTag tag) {
    // nfc_manager 3.x — el id está en data.{technology}.identifier
    final data = tag.data as Map<dynamic, dynamic>?;
    if (data == null) return null;
    final candidates = <List<int>?>[
      _bytes(data['mifare']?['identifier']),
      _bytes(data['nfca']?['identifier']),
      _bytes(data['iso7816']?['identifier']),
      _bytes(data['nfcb']?['identifier']),
      _bytes(data['nfcv']?['identifier']),
    ];
    for (final bytes in candidates) {
      if (bytes != null && bytes.isNotEmpty) {
        return bytes
            .map((b) => b.toRadixString(16).padLeft(2, '0'))
            .join();
      }
    }
    return null;
  }

  List<int>? _bytes(dynamic raw) {
    if (raw == null) return null;
    if (raw is List<int>) return raw;
    if (raw is List) return raw.whereType<int>().toList();
    return null;
  }
}

class NfcUnavailable implements Exception {
  const NfcUnavailable();
  @override
  String toString() => 'El dispositivo no soporta NFC o está desactivado';
}

class NfcTimeout implements Exception {
  const NfcTimeout();
  @override
  String toString() => 'No se detectó ninguna tarjeta';
}

final nfcScanServiceProvider = Provider<NfcScanService>((_) => NfcScanService());
