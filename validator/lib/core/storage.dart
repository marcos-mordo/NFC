import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Almacenamiento cifrado del token de servicio del validador.
///
/// El token se introduce UNA VEZ en onboarding (manual o por QR del admin)
/// y se guarda en Android Keystore. Sin el token, la app vuelve a la pantalla
/// de onboarding.
///
/// También almacenamos:
///  - `serialNumber` del validador (visible en el footer para soporte).
///  - `lastConfig` con la última configuración descargada (línea, tarifa).
class ValidatorStorage {
  ValidatorStorage()
      : _storage = const FlutterSecureStorage(
          aOptions: AndroidOptions(encryptedSharedPreferences: true),
        );

  static const _kToken = 'validator.serviceToken';
  static const _kSerial = 'validator.serialNumber';

  final FlutterSecureStorage _storage;

  Future<String?> readToken() => _storage.read(key: _kToken);
  Future<void> writeToken(String token) => _storage.write(key: _kToken, value: token);

  Future<String?> readSerial() => _storage.read(key: _kSerial);
  Future<void> writeSerial(String serial) => _storage.write(key: _kSerial, value: serial);

  Future<void> clear() async {
    await Future.wait(<Future<void>>[
      _storage.delete(key: _kToken),
      _storage.delete(key: _kSerial),
    ]);
  }
}

final validatorStorageProvider = Provider<ValidatorStorage>((_) => ValidatorStorage());
