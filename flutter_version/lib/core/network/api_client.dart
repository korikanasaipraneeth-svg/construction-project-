import 'dart:async';

import 'package:cookie_jar/cookie_jar.dart';
import 'package:dio/dio.dart';
import 'package:dio_cookie_manager/dio_cookie_manager.dart';
import 'package:flutter/foundation.dart';

import '../config/app_config.dart';
import '../errors/api_exception.dart';
import '../storage/secure_storage_service.dart';

/// Security-hardened HTTP client mirroring `src/lib/client-api.ts`:
/// - Manages HTTP-only `anuradha_session` & `anuradha_refresh` cookies via CookieJar
/// - Persists session tokens safely inside Android EncryptedSharedPreferences
/// - Injects `X-CSRF-Token` header on all non-GET mutations
/// - Performs single-flight `POST /api/auth/refresh` on `401` and retries once
/// - Enforces HTTPS for non-local hosts in release mode
class ApiClient {
  final SecureStorageService storage;
  late final CookieJar cookieJar;
  late final Dio _dio;

  String _baseUrl;
  String? _csrfToken;
  Completer<bool>? _refreshCompleter;
  VoidCallback? onSessionExpired;

  ApiClient({
    required this.storage,
    String? initialBaseUrl,
    Dio? customDio,
    CookieJar? customCookieJar,
  }) : _baseUrl = AppConfig.normalizeBaseUrl(
         initialBaseUrl ?? AppConfig.initialBaseUrl(),
       ) {
    cookieJar = customCookieJar ?? CookieJar();
    _dio =
        customDio ??
        Dio(
          BaseOptions(
            baseUrl: _baseUrl,
            connectTimeout: const Duration(seconds: 15),
            receiveTimeout: const Duration(seconds: 25),
            sendTimeout: const Duration(seconds: 25),
            headers: const {
              'Accept': 'application/json',
              'User-Agent': 'AnuradhaConstructionAndroid/1.0',
            },
            validateStatus: (status) => status != null && status < 600,
          ),
        );
    _dio.interceptors.add(CookieManager(cookieJar));
  }

  String get baseUrl => _baseUrl;
  String? get csrfToken => _csrfToken;

  Future<void> init() async {
    final savedUrl = await storage.readBaseUrl();
    if (savedUrl != null && savedUrl.isNotEmpty) {
      await setBaseUrl(savedUrl, persist: false);
    }
    _csrfToken = await storage.readCsrfToken();
    await _restorePersistedCookies();
  }

  Future<void> setBaseUrl(String rawUrl, {bool persist = true}) async {
    final err = AppConfig.validateBaseUrl(rawUrl, isRelease: kReleaseMode);
    if (err != null) {
      throw ApiException(statusCode: 400, message: err);
    }
    _baseUrl = AppConfig.normalizeBaseUrl(rawUrl);
    _dio.options.baseUrl = _baseUrl;
    if (persist) {
      await storage.writeBaseUrl(_baseUrl);
    }
    await _restorePersistedCookies();
  }

  Future<void> _restorePersistedCookies() async {
    final uri = Uri.tryParse(_baseUrl);
    if (uri == null) return;
    final sess = await storage.readSessionCookie();
    final ref = await storage.readRefreshCookie();
    final csrf = _csrfToken ?? await storage.readCsrfToken();
    final list = <Cookie>[];
    if (sess != null && sess.isNotEmpty) {
      list.add(Cookie('anuradha_session', sess)..path = '/');
    }
    if (csrf != null && csrf.isNotEmpty) {
      list.add(Cookie('anuradha_csrf', csrf)..path = '/');
    }
    if (list.isNotEmpty) {
      await cookieJar.saveFromResponse(uri, list);
    }
    if (ref != null && ref.isNotEmpty) {
      await cookieJar.saveFromResponse(uri.replace(path: '/api/auth'), [
        Cookie('anuradha_refresh', ref)..path = '/api/auth',
      ]);
    }
  }

  Future<void> _syncCookiesToStorage() async {
    final uri = Uri.tryParse(_baseUrl);
    if (uri == null) return;
    final rootCookies = await cookieJar.loadForRequest(uri);
    for (final c in rootCookies) {
      if (c.name == 'anuradha_session' && c.value.isNotEmpty) {
        await storage.writeSessionCookie(c.value);
      } else if (c.name == 'anuradha_csrf' && c.value.isNotEmpty) {
        _csrfToken = Uri.decodeComponent(c.value);
        await storage.writeCsrfToken(_csrfToken!);
      }
    }
    final authCookies = await cookieJar.loadForRequest(
      uri.replace(path: '/api/auth/refresh'),
    );
    for (final c in authCookies) {
      if (c.name == 'anuradha_refresh' && c.value.isNotEmpty) {
        await storage.writeRefreshCookie(c.value);
      }
    }
  }

  Future<void> clearSession() async {
    _csrfToken = null;
    await cookieJar.deleteAll();
    await storage.clearAuthCredentials();
  }

  Future<Map<String, dynamic>> get(
    String path, {
    Map<String, dynamic>? queryParameters,
    bool allowRefresh = true,
  }) => request(
    'GET',
    path,
    queryParameters: queryParameters,
    allowRefresh: allowRefresh,
  );

  Future<Map<String, dynamic>> post(
    String path, {
    Object? data,
    bool allowRefresh = true,
  }) => request('POST', path, data: data, allowRefresh: allowRefresh);

  Future<Map<String, dynamic>> patch(
    String path, {
    Object? data,
    bool allowRefresh = true,
  }) => request('PATCH', path, data: data, allowRefresh: allowRefresh);

  Future<Map<String, dynamic>> delete(
    String path, {
    Object? data,
    bool allowRefresh = true,
  }) => request('DELETE', path, data: data, allowRefresh: allowRefresh);

  Future<Map<String, dynamic>> request(
    String method,
    String path, {
    Object? data,
    Map<String, dynamic>? queryParameters,
    bool allowRefresh = true,
  }) async {
    final upper = method.toUpperCase();
    final headers = <String, dynamic>{};

    if (upper != 'GET' && upper != 'HEAD' && upper != 'OPTIONS') {
      final csrf = _csrfToken ?? await _extractCsrfFromJar();
      if (csrf != null && csrf.isNotEmpty) {
        headers['X-CSRF-Token'] = csrf;
      }
    }

    late final Response<dynamic> response;
    try {
      response = await _dio.request<dynamic>(
        path,
        data: data,
        queryParameters: queryParameters,
        options: Options(method: upper, headers: headers),
      );
    } on DioException catch (e) {
      throw ApiException(
        statusCode: e.response?.statusCode ?? 0,
        message: _friendlyNetworkError(e),
        isNetworkError: true,
      );
    }

    await _syncCookiesToStorage();

    final status = response.statusCode ?? 0;
    if (status == 401 && allowRefresh && !path.startsWith('/api/auth/')) {
      final refreshed = await _tryRefreshSession();
      if (refreshed) {
        return request(
          upper,
          path,
          data: data,
          queryParameters: queryParameters,
          allowRefresh: false,
        );
      }
      await clearSession();
      onSessionExpired?.call();
    }

    final map = _parseBodyMap(response.data);
    if (map['csrfToken'] is String && (map['csrfToken'] as String).isNotEmpty) {
      _csrfToken = map['csrfToken'] as String;
      await storage.writeCsrfToken(_csrfToken!);
    }

    if (status >= 200 && status < 300) {
      return map;
    }

    final errorMsg =
        (map['error'] as String?) ??
        (map['message'] as String?) ??
        'Request failed (HTTP $status).';
    throw ApiException(statusCode: status, message: errorMsg);
  }

  Future<String?> _extractCsrfFromJar() async {
    final uri = Uri.tryParse(_baseUrl);
    if (uri == null) return null;
    final cookies = await cookieJar.loadForRequest(uri);
    for (final c in cookies) {
      if (c.name == 'anuradha_csrf' && c.value.isNotEmpty) {
        return Uri.decodeComponent(c.value);
      }
    }
    return null;
  }

  Future<bool> _tryRefreshSession() async {
    if (_refreshCompleter != null) {
      return _refreshCompleter!.future;
    }
    final completer = Completer<bool>();
    _refreshCompleter = completer;
    try {
      final csrf = _csrfToken ?? await _extractCsrfFromJar();
      final res = await _dio.post<dynamic>(
        '/api/auth/refresh',
        options: Options(
          headers: {if (csrf != null && csrf.isNotEmpty) 'X-CSRF-Token': csrf},
        ),
      );
      if ((res.statusCode ?? 0) >= 200 && (res.statusCode ?? 0) < 300) {
        await _syncCookiesToStorage();
        final body = _parseBodyMap(res.data);
        if (body['csrfToken'] is String) {
          _csrfToken = body['csrfToken'] as String;
          await storage.writeCsrfToken(_csrfToken!);
        }
        completer.complete(true);
        return true;
      }
      completer.complete(false);
      return false;
    } catch (_) {
      completer.complete(false);
      return false;
    } finally {
      _refreshCompleter = null;
    }
  }

  Map<String, dynamic> _parseBodyMap(dynamic raw) {
    if (raw is Map<String, dynamic>) return raw;
    if (raw is Map) {
      return raw.map((k, v) => MapEntry(k.toString(), v));
    }
    return <String, dynamic>{};
  }

  String _friendlyNetworkError(DioException e) {
    switch (e.type) {
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.receiveTimeout:
      case DioExceptionType.sendTimeout:
        return 'Connection timed out while contacting $_baseUrl.';
      case DioExceptionType.connectionError:
        return 'Unable to reach server at $_baseUrl. Verify Next.js backend is running.';
      case DioExceptionType.badCertificate:
        return 'TLS certificate verification failed.';
      default:
        return 'Network request failed. Please try again.';
    }
  }
}
