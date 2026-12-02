import 'package:flutter/material.dart';

/// Luxury architectural design system matching the Anuradha Construction web identity.
class AppColors {
  static const navyDeep = Color(0xFF040B15);
  static const navySurface = Color(0xFF06101E);
  static const navyCard = Color(0xFF0B1F3A);
  static const gold = Color(0xFFD4A72C);
  static const goldSoft = Color(0xFFF5E3A1);
  static const goldDark = Color(0xFFB88E1E);
  static const teal = Color(0xFF0F9D8A);
  static const orangePortal = Color(0xFFEA580C);
  static const lightBg = Color(0xFFF8FAFC);
  static const lightBorder = Color(0xFFE2E8F0);
  static const textDark = Color(0xFF111827);
  static const textMuted = Color(0xFF64748B);
}

class AppTheme {
  static ThemeData light() {
    const scheme = ColorScheme.light(
      primary: AppColors.navyCard,
      onPrimary: Colors.white,
      secondary: AppColors.gold,
      onSecondary: AppColors.navyDeep,
      tertiary: AppColors.teal,
      surface: Colors.white,
      onSurface: AppColors.textDark,
      error: Color(0xFFDC2626),
    );
    return _baseTheme(scheme, AppColors.lightBg, AppColors.lightBorder);
  }

  static ThemeData dark() {
    const scheme = ColorScheme.dark(
      primary: AppColors.gold,
      onPrimary: AppColors.navyDeep,
      secondary: AppColors.teal,
      onSecondary: Colors.white,
      tertiary: AppColors.goldSoft,
      surface: AppColors.navyCard,
      onSurface: Colors.white,
      error: Color(0xFFF87171),
    );
    return _baseTheme(
      scheme,
      AppColors.navySurface,
      Colors.white.withValues(alpha: 0.12),
    );
  }

  static ThemeData _baseTheme(
    ColorScheme scheme,
    Color scaffoldBg,
    Color borderColor,
  ) {
    final isDark = scheme.brightness == Brightness.dark;
    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      scaffoldBackgroundColor: scaffoldBg,
      appBarTheme: AppBarTheme(
        backgroundColor: isDark ? AppColors.navyDeep : Colors.white,
        foregroundColor: scheme.onSurface,
        elevation: 0,
        surfaceTintColor: Colors.transparent,
        centerTitle: false,
      ),
      cardTheme: CardThemeData(
        color: scheme.surface,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: BorderSide(color: borderColor),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: isDark ? AppColors.navySurface : AppColors.lightBg,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 14,
          vertical: 14,
        ),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: borderColor),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: borderColor),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: AppColors.gold, width: 1.6),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          minimumSize: const Size(0, 48),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
          ),
          textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: const Size(0, 46),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
          ),
          side: BorderSide(color: borderColor),
        ),
      ),
    );
  }
}
