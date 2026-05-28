import 'dart:convert';
import 'dart:io';

import 'package:crypto/crypto.dart';
import 'package:dio/dio.dart';
import 'package:dio/io.dart';
import 'package:logger/logger.dart';

import '../env.dart';

/// Certificate pinning para Dio.
///
/// Compara el SHA-256 del DER del certificado del servidor contra una lista
/// de huellas embebidas en el build vía `--dart-define`. Si no coincide
/// ninguna, la conexión se rechaza.
///
/// Política de pin:
///  - Aceptamos **lista** de pins para permitir rotación: durante el periodo
///    de transición se incluyen el pin antiguo y el nuevo. Tras renovar el
///    cert en producción, retiramos el pin antiguo en la siguiente release.
///  - Trade-off conocido: hacemos pin al **cert completo**, no al SPKI.
///    Si renovamos el cert (incluso manteniendo la misma clave pública con
///    Let's Encrypt) hay que actualizar el pin antes de la renovación.
///    Para evitar romper la app, configurar SIEMPRE 2 pins en producción:
///    el actual + el próximo.
///  - En **dev** (`FLAVOR=dev`) o sin pins configurados, el pinning se
///    desactiva automáticamente.
///
/// Cómo obtener el pin de tu cert (en bash):
///   echo | openssl s_client -servername api.nfc-elpuerto.com \
///                           -connect api.nfc-elpuerto.com:443 2>/dev/null \
///     | openssl x509 -outform der \
///     | openssl dgst -sha256 -binary \
///     | base64
abstract final class CertPinning {
  static const _pinsRaw = String.fromEnvironment('CERT_PINS', defaultValue: '');
  static const _disabled = bool.fromEnvironment('DISABLE_CERT_PIN', defaultValue: false);

  static List<String> get pins => _pinsRaw
      .split(',')
      .map((s) => s.trim())
      .where((s) => s.isNotEmpty)
      .toList(growable: false);

  static bool get enabled => !_disabled && !AppEnv.isDev && pins.isNotEmpty;
}

/// Crea el [HttpClientAdapter] de Dio con o sin pinning según configuración.
HttpClientAdapter buildPinnedAdapter() {
  final logger = Logger(printer: SimplePrinter());
  if (!CertPinning.enabled) {
    logger.w('CertPinning desactivado (dev o sin pins configurados).');
    return IOHttpClientAdapter();
  }

  final pins = CertPinning.pins;
  logger.i('CertPinning activo con ${pins.length} pin(s).');

  return IOHttpClientAdapter(
    validateCertificate: (cert, host, port) {
      if (cert == null) {
        logger.e('CertPinning: no se recibió certificado de $host');
        return false;
      }
      final digest = sha256.convert(cert.der);
      final encoded = base64.encode(digest.bytes);
      final ok = pins.contains(encoded);
      if (!ok) {
        logger.e('Cert pinning FAILED para $host:$port — abortando');
      }
      return ok;
    },
  );
}
