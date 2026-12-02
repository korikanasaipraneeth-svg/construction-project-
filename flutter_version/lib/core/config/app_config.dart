import 'package:flutter/foundation.dart';

/// Environment and domain configuration for the Anuradha Construction mobile app.
class AppConfig {
  static const String appName = 'Anuradha Construction';
  static const String androidApplicationId = 'com.anuradhaconstruction.mobile';

  /// Default Next.js backend URL used in debug mode (Android emulator host loopback).
  /// Users can override this safely from the Server Connection sheet on Login/Settings.
  static const String defaultDebugBaseUrl = 'http://10.0.2.2:3000';

  /// Compiled-time override via `--dart-define=API_BASE_URL=https://...`
  static const String compileTimeBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: '',
  );

  static String initialBaseUrl() {
    if (compileTimeBaseUrl.isNotEmpty) {
      return normalizeBaseUrl(compileTimeBaseUrl);
    }
    return defaultDebugBaseUrl;
  }

  static String normalizeBaseUrl(String raw) {
    final trimmed = raw.trim();
    if (trimmed.isEmpty) return defaultDebugBaseUrl;
    return trimmed.replaceAll(RegExp(r'/+$'), '');
  }

  /// Enforce HTTPS for non-local domains in release builds.
  static String? validateBaseUrl(String raw, {bool isRelease = kReleaseMode}) {
    final uri = Uri.tryParse(raw.trim());
    if (uri == null || !uri.hasScheme || uri.host.isEmpty) {
      return 'Enter a valid URL (e.g. https://api.example.com or http://10.0.2.2:3000).';
    }
    if (uri.scheme != 'https' && uri.scheme != 'http') {
      return 'Only http:// (local dev) and https:// URLs are supported.';
    }
    final isLocalHost =
        uri.host == '10.0.2.2' ||
        uri.host == '127.0.0.1' ||
        uri.host == 'localhost';
    if (isRelease && uri.scheme != 'https' && !isLocalHost) {
      return 'Production release builds require HTTPS for remote hosts.';
    }
    return null;
  }

  static String resolveMediaUrl(String? rawUrl, String baseUrl) {
    if (rawUrl == null || rawUrl.trim().isEmpty) return '';
    final trimmed = rawUrl.trim();
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }
    if (trimmed.startsWith('/')) {
      return '${normalizeBaseUrl(baseUrl)}$trimmed';
    }
    return '${normalizeBaseUrl(baseUrl)}/$trimmed';
  }

  static const List<String> propertyCategories = [
    'All',
    'Residential Lands',
    'Open Plots',
    'Apartments',
    'Flats',
    'Villas',
    'Residential Ventures',
    'Commercial Properties',
    'Agricultural Lands',
  ];

  static const List<String> creatableCategories = [
    'Residential Lands',
    'Open Plots',
    'Apartments',
    'Flats',
    'Villas',
    'Residential Ventures',
    'Commercial Properties',
    'Agricultural Lands',
  ];

  static const List<String> listingPurposes = [
    'SALE',
    'RENT',
    'LEASE',
    'JOINT_VENTURE',
  ];

  static const List<String> areaUnits = [
    'Sq.Ft',
    'Sq.Yds',
    'Acres',
    'Hectares',
    'Sq.Meters',
  ];

  static const List<String> visitTimeSlots = [
    '09:30 AM - 10:30 AM',
    '11:00 AM - 12:00 PM',
    '02:00 PM - 03:00 PM',
    '04:00 PM - 05:00 PM',
    '05:30 PM - 06:30 PM',
  ];

  static const List<String> portfolioCategories = [
    'All',
    'Villas',
    'Flats & Apartments',
    'Houses & Townhomes',
    'Mansion Plots',
    'Gated Communities',
    'Commercial Hubs',
  ];
}
