import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Encrypted local storage for session tokens, CSRF token, and safe client preferences.
/// Never stores plaintext passwords or private mediator contact lists.
class SecureStorageService {
  static const _kBaseUrl = 'anuradha_api_base_url';
  static const _kCsrfToken = 'anuradha_csrf_token';
  static const _kSessionCookie = 'anuradha_session_cookie';
  static const _kRefreshCookie = 'anuradha_refresh_cookie';
  static const _kThemeMode = 'anuradha_theme_mode';

  final FlutterSecureStorage _storage;
  final Map<String, String> _memoryFallback = <String, String>{};

  SecureStorageService({FlutterSecureStorage? storage})
    : _storage =
          storage ??
          const FlutterSecureStorage(
            aOptions: AndroidOptions(encryptedSharedPreferences: true),
          );

  Future<String?> _read(String key) async {
    try {
      return await _storage.read(key: key) ?? _memoryFallback[key];
    } on PlatformException {
      return _memoryFallback[key];
    } on MissingPluginException {
      return _memoryFallback[key];
    }
  }

  Future<void> _write(String key, String value) async {
    _memoryFallback[key] = value;
    try {
      await _storage.write(key: key, value: value);
    } on PlatformException {
      // Fallback already populated for unit tests or unsupported shells.
    } on MissingPluginException {
      // Headless unit test environment.
    }
  }

  Future<void> _delete(String key) async {
    _memoryFallback.remove(key);
    try {
      await _storage.delete(key: key);
    } on PlatformException {
      // Ignore in test fallback mode.
    } on MissingPluginException {
      // Ignore in test fallback mode.
    }
  }

  Future<String?> readBaseUrl() => _read(_kBaseUrl);
  Future<void> writeBaseUrl(String url) => _write(_kBaseUrl, url);

  Future<String?> readCsrfToken() => _read(_kCsrfToken);
  Future<void> writeCsrfToken(String token) => _write(_kCsrfToken, token);

  Future<String?> readSessionCookie() => _read(_kSessionCookie);
  Future<void> writeSessionCookie(String value) =>
      _write(_kSessionCookie, value);

  Future<String?> readRefreshCookie() => _read(_kRefreshCookie);
  Future<void> writeRefreshCookie(String value) =>
      _write(_kRefreshCookie, value);

  Future<String?> readThemeMode() => _read(_kThemeMode);
  Future<void> writeThemeMode(String mode) => _write(_kThemeMode, mode);

  Future<void> clearAuthCredentials() async {
    await _delete(_kCsrfToken);
    await _delete(_kSessionCookie);
    await _delete(_kRefreshCookie);
  }
}
