import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/config/app_config.dart';
import '../core/network/api_client.dart';
import '../core/storage/secure_storage_service.dart';
import '../features/admin/admin_shell.dart';
import '../features/home/guest_home_screen.dart';
import '../features/splash/splash_screen.dart';
import '../features/user/user_shell.dart';
import '../features/vendor/vendor_pending_screen.dart';
import '../features/vendor/vendor_shell.dart';
import '../shared/services/auth_provider.dart';
import '../shared/services/marketplace_service.dart';
import '../shared/services/theme_provider.dart';
import '../theme/app_theme.dart';

/// Root Application widget wiring dependency injection, Light/Dark theme,
/// and strict server-backed RBAC & vendor-approval navigation gating.
class AnuradhaApp extends StatelessWidget {
  final AuthProvider? authProviderOverride;
  final MarketplaceService? marketplaceServiceOverride;
  final ThemeProvider? themeProviderOverride;

  const AnuradhaApp({
    super.key,
    this.authProviderOverride,
    this.marketplaceServiceOverride,
    this.themeProviderOverride,
  });

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        if (themeProviderOverride != null)
          ChangeNotifierProvider<ThemeProvider>.value(
            value: themeProviderOverride!,
          )
        else
          ChangeNotifierProvider<ThemeProvider>(
            create: (_) => ThemeProvider(SecureStorageService())..init(),
          ),
        if (authProviderOverride != null)
          ChangeNotifierProvider<AuthProvider>.value(
            value: authProviderOverride!,
          )
        else
          ChangeNotifierProvider<AuthProvider>(
            create: (_) {
              final storage = SecureStorageService();
              final api = ApiClient(storage: storage);
              return AuthProvider(api)..init();
            },
          ),
        if (marketplaceServiceOverride != null)
          Provider<MarketplaceService>.value(value: marketplaceServiceOverride!)
        else
          ProxyProvider<AuthProvider, MarketplaceService>(
            update: (_, auth, prev) => prev ?? MarketplaceService(auth.api),
          ),
      ],
      child: Consumer<ThemeProvider>(
        builder: (_, theme, _) => MaterialApp(
          title: AppConfig.appName,
          debugShowCheckedModeBanner: false,
          theme: AppTheme.light(),
          darkTheme: AppTheme.dark(),
          themeMode: theme.themeMode,
          home: const RoleGate(),
        ),
      ),
    );
  }
}

/// Server-driven Role-Based Access Control (RBAC) & Vendor Approval router.
class RoleGate extends StatelessWidget {
  const RoleGate({super.key});

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();

    if (!auth.initialized) {
      return const SplashScreen();
    }

    final user = auth.user;
    if (user == null) {
      return const GuestHomeScreen();
    }

    if (user.isAdmin) {
      return const AdminShell();
    }

    if (user.isVendor) {
      return user.isApprovedVendor
          ? const VendorShell()
          : const VendorPendingScreen();
    }

    return const UserShell();
  }
}
