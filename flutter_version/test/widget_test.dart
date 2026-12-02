import 'dart:convert';
import 'dart:typed_data';

import 'package:anuradha_construction/app/app.dart';
import 'package:anuradha_construction/core/network/api_client.dart';
import 'package:anuradha_construction/core/storage/secure_storage_service.dart';
import 'package:anuradha_construction/features/authentication/auth_screen.dart';
import 'package:anuradha_construction/features/vendor/vendor_pending_screen.dart';
import 'package:anuradha_construction/shared/services/auth_provider.dart';
import 'package:anuradha_construction/shared/services/marketplace_service.dart';
import 'package:anuradha_construction/shared/services/theme_provider.dart';
import 'package:cookie_jar/cookie_jar.dart';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

class _StubAdapter implements HttpClientAdapter {
  final Future<ResponseBody> Function(RequestOptions options) onRequest;

  _StubAdapter(this.onRequest);

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) => onRequest(options);

  @override
  void close({bool force = false}) {}
}

class _InMemoryStorage extends SecureStorageService {
  final Map<String, String> _mem = {};

  @override
  Future<String?> readBaseUrl() async => _mem['baseUrl'];

  @override
  Future<void> writeBaseUrl(String url) async => _mem['baseUrl'] = url;

  @override
  Future<String?> readCsrfToken() async => _mem['csrf'];

  @override
  Future<void> writeCsrfToken(String token) async => _mem['csrf'] = token;

  @override
  Future<String?> readSessionCookie() async => _mem['session'];

  @override
  Future<void> writeSessionCookie(String value) async =>
      _mem['session'] = value;

  @override
  Future<String?> readRefreshCookie() async => _mem['refresh'];

  @override
  Future<void> writeRefreshCookie(String value) async =>
      _mem['refresh'] = value;

  @override
  Future<String?> readThemeMode() async => _mem['theme'];

  @override
  Future<void> writeThemeMode(String mode) async => _mem['theme'] = mode;

  @override
  Future<void> clearAuthCredentials() async {
    _mem.remove('csrf');
    _mem.remove('session');
    _mem.remove('refresh');
  }
}

ResponseBody _okJson(Map<String, dynamic> map) => ResponseBody.fromString(
  jsonEncode(map),
  200,
  headers: {
    Headers.contentTypeHeader: [Headers.jsonContentType],
  },
);

Future<({AuthProvider auth, _InMemoryStorage storage})> _makeReadyAuth(
  Future<ResponseBody> Function(RequestOptions) onRequest,
) async {
  final storage = _InMemoryStorage();
  final dio = Dio(
    BaseOptions(
      baseUrl: 'http://10.0.2.2:3000',
      validateStatus: (s) => s != null && s < 600,
    ),
  );
  dio.httpClientAdapter = _StubAdapter(onRequest);
  final client = ApiClient(
    storage: storage,
    initialBaseUrl: 'http://10.0.2.2:3000',
    customDio: dio,
    customCookieJar: CookieJar(),
  );
  final auth = AuthProvider(client);
  await auth.init();
  return (auth: auth, storage: storage);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  testWidgets(
    'Guest screen renders cleanly at 320px and 800px viewports',
    timeout: const Timeout(Duration(seconds: 15)),
    (tester) async {
      final setup = await tester.runAsync(
        () => _makeReadyAuth((opt) async {
          if (opt.path == '/api/auth/me') {
            return _okJson({'authenticated': false, 'user': null});
          }
          if (opt.path == '/api/projects') {
            return _okJson({
              'projects': [
                {
                  'id': 'proj-1',
                  'slug': 'aurelia',
                  'category': 'Villas',
                  'title': 'Aurelia Sky Villas',
                  'tagline': 'Signature elevated villas',
                  'location': 'Jubilee Hills',
                  'units': '24 Units',
                  'area': '4500 Sq.Ft',
                  'floors': 'G+2',
                  'status': 'Completed',
                  'badge': 'FLAGSHIP',
                  'image': '',
                  'blueprint': 'Luxury blueprint specs',
                  'highlights': ['Solar Roof'],
                },
              ],
            });
          }
          if (opt.path == '/api/properties') {
            return _okJson({
              'properties': [],
              'pagination': {'total': 0},
            });
          }
          return _okJson({});
        }),
      );
      final ready = setup!;
      final theme = ThemeProvider(ready.storage);
      final market = MarketplaceService(ready.auth.api);

      await tester.binding.setSurfaceSize(const Size(320, 640));
      await tester.pumpWidget(
        AnuradhaApp(
          authProviderOverride: ready.auth,
          marketplaceServiceOverride: market,
          themeProviderOverride: theme,
        ),
      );
      await tester.pump();
      for (var i = 0; i < 6; i++) {
        await tester.runAsync(
          () => Future<void>.delayed(const Duration(milliseconds: 30)),
        );
        await tester.pump(const Duration(milliseconds: 60));
      }

      expect(find.text('Anuradha Construction'), findsOneWidget);
      await tester.scrollUntilVisible(
        find.text('Aurelia Sky Villas'),
        220,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text('Aurelia Sky Villas'), findsOneWidget);
      expect(tester.takeException(), isNull);

      await tester.binding.setSurfaceSize(const Size(800, 1024));
      await tester.pump(const Duration(milliseconds: 200));
      expect(tester.takeException(), isNull);
      await tester.binding.setSurfaceSize(null);
    },
  );

  testWidgets(
    'Pending Vendor is strictly gated into VendorPendingScreen',
    timeout: const Timeout(Duration(seconds: 15)),
    (tester) async {
      final setup = await tester.runAsync(
        () => _makeReadyAuth((opt) async {
          if (opt.path == '/api/auth/me') {
            return _okJson({
              'authenticated': true,
              'user': {
                'id': 'v-1',
                'email': 'pending@vendor.in',
                'accountType': 'vendor',
                'role': 'vendor',
                'fullName': 'Pending Partner',
                'emailVerified': true,
                'isActive': true,
                'mfaEnabled': false,
                'permissions': <String>[],
                'vendorApprovalStatus': 'PENDING_APPROVAL',
                'vendorCompanyName': 'Pending Infra Ltd',
              },
            });
          }
          if (opt.path == '/api/vendor/status') {
            return _okJson({
              'vendor': {
                'company_name': 'Pending Infra Ltd',
                'approval_status': 'PENDING_APPROVAL',
              },
              'approvalHistory': [],
            });
          }
          if (opt.path == '/api/documents') {
            return _okJson({'documents': []});
          }
          return _okJson({});
        }),
      );
      final ready = setup!;
      final theme = ThemeProvider(ready.storage);
      final market = MarketplaceService(ready.auth.api);

      await tester.pumpWidget(
        AnuradhaApp(
          authProviderOverride: ready.auth,
          marketplaceServiceOverride: market,
          themeProviderOverride: theme,
        ),
      );
      await tester.pump();
      for (var i = 0; i < 6; i++) {
        await tester.runAsync(
          () => Future<void>.delayed(const Duration(milliseconds: 30)),
        );
        await tester.pump(const Duration(milliseconds: 60));
      }

      expect(find.byType(VendorPendingScreen), findsOneWidget);
      expect(find.text('Vendor Verification Gate'), findsOneWidget);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets(
    'AuthScreen switches between Sign In, Buyer, and Vendor tabs',
    timeout: const Timeout(Duration(seconds: 15)),
    (tester) async {
      final setup = await tester.runAsync(
        () => _makeReadyAuth((opt) async {
          if (opt.path == '/api/auth/me') {
            return _okJson({'authenticated': false, 'user': null});
          }
          if (opt.path == '/api/projects') {
            return _okJson({'projects': []});
          }
          if (opt.path == '/api/properties') {
            return _okJson({
              'properties': [],
              'pagination': {'total': 0},
            });
          }
          return _okJson({});
        }),
      );
      final ready = setup!;
      final theme = ThemeProvider(ready.storage);
      final market = MarketplaceService(ready.auth.api);

      await tester.pumpWidget(
        AnuradhaApp(
          authProviderOverride: ready.auth,
          marketplaceServiceOverride: market,
          themeProviderOverride: theme,
        ),
      );
      await tester.pump();
      for (var i = 0; i < 6; i++) {
        await tester.runAsync(
          () => Future<void>.delayed(const Duration(milliseconds: 30)),
        );
        await tester.pump(const Duration(milliseconds: 60));
      }

      await tester.tap(find.text('Sign In'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 350));

      expect(find.byType(AuthScreen), findsOneWidget);
      expect(
        find.descendant(
          of: find.byType(AuthScreen),
          matching: find.text('Buyer Sign Up'),
        ),
        findsOneWidget,
      );
      await tester.tap(find.text('Vendor Partner'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 350));
      expect(find.text('15-Char GSTIN *'), findsOneWidget);
      expect(tester.takeException(), isNull);
    },
  );
}
