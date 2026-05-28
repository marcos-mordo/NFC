import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Persiste tokens de auth en almacenamiento cifrado nativo:
///   - Android: EncryptedSharedPreferences (AES-256 GCM, llave en Android Keystore)
///   - iOS: Keychain Services (kSecAttrAccessibleAfterFirstUnlock)
///
/// Usa flags `encryptedSharedPreferences: true` en Android. En iOS las opciones
/// por defecto ya van por Keychain.
///
/// NO almacenamos passwords en claro — sólo `accessToken`, `refreshToken`
/// y un `deviceId` UUID v4 generado en primer arranque para binding del refresh.
class AuthStorage {
  AuthStorage()
      : _storage = const FlutterSecureStorage(
          aOptions: AndroidOptions(encryptedSharedPreferences: true),
          iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock),
        );

  static const _accessKey = 'auth.accessToken';
  static const _refreshKey = 'auth.refreshToken';
  static const _deviceIdKey = 'auth.deviceId';

  final FlutterSecureStorage _storage;

  Future<String?> readAccessToken() => _storage.read(key: _accessKey);
  Future<String?> readRefreshToken() => _storage.read(key: _refreshKey);
  Future<String?> readDeviceId() => _storage.read(key: _deviceIdKey);

  Future<void> writeTokens({required String accessToken, required String refreshToken}) async {
    await Future.wait(<Future<void>>[
      _storage.write(key: _accessKey, value: accessToken),
      _storage.write(key: _refreshKey, value: refreshToken),
    ]);
  }

  Future<void> writeAccessToken(String token) =>
      _storage.write(key: _accessKey, value: token);

  Future<void> writeDeviceId(String id) =>
      _storage.write(key: _deviceIdKey, value: id);

  Future<void> clear() async {
    await Future.wait(<Future<void>>[
      _storage.delete(key: _accessKey),
      _storage.delete(key: _refreshKey),
    ]);
  }
}
