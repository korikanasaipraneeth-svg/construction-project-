import 'dart:convert';
import 'dart:typed_data';

import 'package:anuradha_construction/core/network/api_client.dart';
import 'package:anuradha_construction/core/storage/secure_storage_service.dart';
import 'package:cookie_jar/cookie_jar.dart';
import 'package:dio/dio.dart';
import 'package:dio_cookie_manager/dio_cookie_manager.dart';
import 'package:flutter_test/flutter_test.dart';

class _CapturedCall {
  final String method;
  final String path;
  final Map<String, dynamic> headers;

  _CapturedCall(this.method, this.path, this.headers);
}

class _FakeHttpAdapter implements HttpClientAdapter {
  final List<_CapturedCall> calls = [];
  final Future<ResponseBody> Function(RequestOptions options) handler;

  _FakeHttpAdapter(this.handler);

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    calls.add(
      _CapturedCall(options.method, options.path, Map.of(options.headers)),
    );
    return handler(options);
  }

  @override
  void close({bool force = false}) {}
}

ResponseBody _jsonResponse(
  int status,
  Map<String, dynamic> body, {
  Map<String, List<String>>? headers,
}) {
  return ResponseBody.fromString(
    jsonEncode(body),
    status,
    headers: {
      Headers.contentTypeHeader: [Headers.jsonContentType],
      ...?headers,
    },
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
    'ApiClient sends X-CSRF-Token on POST and refreshes once on 401',
    () async {
      final storage = SecureStorageService();
      final jar = CookieJar();
      final dio = Dio(
        BaseOptions(
          baseUrl: 'http://10.0.2.2:3000',
          validateStatus: (s) => s != null && s < 600,
        ),
      );
      dio.interceptors.add(CookieManager(jar));

      int protectedAttempts = 0;
      int refreshCount = 0;
      final adapter = _FakeHttpAdapter((options) async {
        if (options.path == '/api/auth/login') {
          return _jsonResponse(
            200,
            {
              'csrfToken': 'csrf-secret-123',
              'user': {'id': 'u1'},
            },
            headers: {
              'set-cookie': [
                'anuradha_session=sess1; Path=/; HttpOnly',
                'anuradha_csrf=csrf-secret-123; Path=/',
              ],
            },
          );
        }
        if (options.path == '/api/user/enquiries') {
          protectedAttempts += 1;
          if (protectedAttempts == 1) {
            return _jsonResponse(401, {'error': 'Session expired'});
          }
          return _jsonResponse(200, {'ok': true});
        }
        if (options.path == '/api/auth/refresh') {
          refreshCount += 1;
          return _jsonResponse(
            200,
            {'csrfToken': 'csrf-refreshed-456'},
            headers: {
              'set-cookie': [
                'anuradha_session=sess2; Path=/; HttpOnly',
                'anuradha_csrf=csrf-refreshed-456; Path=/',
              ],
            },
          );
        }
        return _jsonResponse(404, {'error': 'Not found'});
      });
      dio.httpClientAdapter = adapter;

      final client = ApiClient(
        storage: storage,
        initialBaseUrl: 'http://10.0.2.2:3000',
        customDio: dio,
        customCookieJar: jar,
      );

      await client.post('/api/auth/login', data: {'email': 'a@b.com'});
      expect(await storage.readCsrfToken(), 'csrf-secret-123');

      final res = await client.post(
        '/api/user/enquiries',
        data: {'subject': 'Hi'},
      );
      expect(res['ok'], isTrue);
      expect(refreshCount, 1);
      expect(protectedAttempts, 2);

      final secondEnquiryCall = adapter.calls
          .where((c) => c.path == '/api/user/enquiries')
          .last;
      expect(secondEnquiryCall.headers['X-CSRF-Token'], 'csrf-refreshed-456');

      await client.clearSession();
      expect(await storage.readCsrfToken(), isNull);
      expect(await storage.readSessionCookie(), isNull);
    },
  );
}
