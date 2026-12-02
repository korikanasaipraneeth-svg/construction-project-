import 'dart:convert';
import 'dart:typed_data';

import 'package:anuradha_construction/app/app.dart';
import 'package:anuradha_construction/core/network/api_client.dart';
import 'package:anuradha_construction/core/storage/secure_storage_service.dart';
import 'package:anuradha_construction/shared/services/auth_provider.dart';
import 'package:anuradha_construction/shared/services/marketplace_service.dart';
import 'package:anuradha_construction/shared/services/theme_provider.dart';
import 'package:cookie_jar/cookie_jar.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';

class _SmokeAdapter implements HttpClientAdapter {
  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    final map = switch (options.path) {
      '/api/auth/me' => {'authenticated': false, 'user': null},
      '/api/projects' => {'projects': []},
      '/api/properties' => {
        'properties': [],
        'pagination': {'total': 0},
      },
      _ => <String, dynamic>{},
    };
    return ResponseBody.fromString(
      jsonEncode(map),
      200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('Full app cold boot and theme toggle smoke test', (tester) async {
    final storage = SecureStorageService();
    final dio = Dio(BaseOptions(baseUrl: 'http://10.0.2.2:3000'));
    dio.httpClientAdapter = _SmokeAdapter();
    final api = ApiClient(
      storage: storage,
      initialBaseUrl: 'http://10.0.2.2:3000',
      customDio: dio,
      customCookieJar: CookieJar(),
    );
    final auth = AuthProvider(api);
    await auth.init();
    final theme = ThemeProvider(storage);

    await tester.pumpWidget(
      AnuradhaApp(
        authProviderOverride: auth,
        marketplaceServiceOverride: MarketplaceService(api),
        themeProviderOverride: theme,
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Anuradha Construction'), findsOneWidget);
    await theme.toggleTheme();
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  });
}
