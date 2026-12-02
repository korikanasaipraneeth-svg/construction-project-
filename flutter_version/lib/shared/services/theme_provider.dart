import 'package:flutter/material.dart';

import '../../core/storage/secure_storage_service.dart';

class ThemeProvider extends ChangeNotifier {
  final SecureStorageService _storage;
  ThemeMode _themeMode = ThemeMode.dark;

  ThemeProvider(this._storage);

  ThemeMode get themeMode => _themeMode;

  Future<void> init() async {
    final saved = await _storage.readThemeMode();
    if (saved == 'light') {
      _themeMode = ThemeMode.light;
    } else if (saved == 'dark') {
      _themeMode = ThemeMode.dark;
    } else if (saved == 'system') {
      _themeMode = ThemeMode.system;
    }
    notifyListeners();
  }

  Future<void> toggleTheme() async {
    _themeMode = _themeMode == ThemeMode.dark
        ? ThemeMode.light
        : ThemeMode.dark;
    await _storage.writeThemeMode(
      _themeMode == ThemeMode.dark ? 'dark' : 'light',
    );
    notifyListeners();
  }

  Future<void> setThemeMode(ThemeMode mode) async {
    _themeMode = mode;
    final label = switch (mode) {
      ThemeMode.light => 'light',
      ThemeMode.dark => 'dark',
      ThemeMode.system => 'system',
    };
    await _storage.writeThemeMode(label);
    notifyListeners();
  }
}
