import 'package:flutter/foundation.dart';

import '../../core/network/api_client.dart';
import '../models/user_model.dart';

/// Central authentication, RBAC, and session manager backed exclusively by `/api/auth/*` & `/api/profile`.
class AuthProvider extends ChangeNotifier {
  final ApiClient api;

  UserModel? _user;
  Map<String, dynamic>? _profile;
  bool _initialized = false;
  bool _busy = false;
  String? _lastError;

  AuthProvider(this.api) {
    api.onSessionExpired = _handleExpiredSession;
  }

  UserModel? get user => _user;
  Map<String, dynamic>? get profile => _profile;
  bool get initialized => _initialized;
  bool get isBusy => _busy;
  bool get isAuthenticated => _user != null;
  String? get lastError => _lastError;
  String get baseUrl => api.baseUrl;

  void _handleExpiredSession() {
    if (_user != null) {
      _user = null;
      _profile = null;
      notifyListeners();
    }
  }

  Future<void> init() async {
    await api.init();
    await refreshMe(silent: true);
    _initialized = true;
    notifyListeners();
  }

  Future<void> updateBaseUrl(String url) async {
    await api.setBaseUrl(url);
    notifyListeners();
  }

  Future<bool> checkBackendHealth() async {
    final res = await api.get('/api/health', allowRefresh: false);
    return res['status'] == 'ok';
  }

  Future<void> refreshMe({bool silent = false}) async {
    try {
      final res = await api.get('/api/auth/me', allowRefresh: true);
      if (res['authenticated'] == true && res['user'] is Map) {
        _user = UserModel.fromJson(
          (res['user'] as Map).map((k, v) => MapEntry(k.toString(), v)),
        );
        _profile = res['profile'] is Map
            ? (res['profile'] as Map).map((k, v) => MapEntry(k.toString(), v))
            : null;
        _lastError = null;
      } else {
        _user = null;
        _profile = null;
      }
    } catch (e) {
      _user = null;
      _profile = null;
      if (!silent) {
        _lastError = e.toString();
      }
    } finally {
      notifyListeners();
    }
  }

  Future<AuthLoginOutcome> login({
    required String email,
    required String password,
  }) async {
    _busy = true;
    _lastError = null;
    notifyListeners();
    try {
      final res = await api.post(
        '/api/auth/login',
        data: {'email': email.trim(), 'password': password},
        allowRefresh: false,
      );
      if (res['mfaRequired'] == true) {
        return AuthLoginOutcome(
          mfaRequired: true,
          challengeToken: res['challengeToken']?.toString(),
          email: email.trim(),
          message: res['message']?.toString(),
        );
      }
      await refreshMe();
      return AuthLoginOutcome(mfaRequired: false, user: _user);
    } finally {
      _busy = false;
      notifyListeners();
    }
  }

  Future<UserModel?> verifyMfa({
    required String challengeToken,
    required String otp,
  }) async {
    _busy = true;
    notifyListeners();
    try {
      await api.post(
        '/api/auth/verify-mfa',
        data: {'challengeToken': challengeToken, 'otp': otp.trim()},
        allowRefresh: false,
      );
      await refreshMe();
      return _user;
    } finally {
      _busy = false;
      notifyListeners();
    }
  }

  Future<Map<String, dynamic>> registerCustomer({
    required String fullName,
    required String email,
    required String phone,
    required String password,
    required String confirmPassword,
    String govtId = '',
    String residenceType = 'Resident Indian (Domestic)',
    String propertyInterest = 'Luxury Villas & Estates',
    String city = '',
    String state = '',
    bool mfaEnabled = true,
  }) async {
    _busy = true;
    notifyListeners();
    try {
      return await api.post(
        '/api/auth/register',
        data: {
          'accountType': 'customer',
          'fullName': fullName.trim(),
          'email': email.trim(),
          'phone': phone.trim(),
          'govtId': govtId.trim().toUpperCase(),
          'residenceType': residenceType,
          'propertyInterest': propertyInterest,
          'city': city.trim(),
          'state': state.trim(),
          'mfaEnabled': mfaEnabled,
          'agreeTerms': true,
          'password': password,
          'confirmPassword': confirmPassword,
        },
        allowRefresh: false,
      );
    } finally {
      _busy = false;
      notifyListeners();
    }
  }

  Future<Map<String, dynamic>> registerVendor({
    required String companyName,
    required String authorizedSignatory,
    required String email,
    required String phone,
    required String gstin,
    required String password,
    required String confirmPassword,
    String cinMsme = '',
    String reraRegistration = '',
    String vendorType = 'Property Developer / Builder',
    String vendorCategory = 'Residential Properties & Villas',
    String annualTurnover = '₹5 Cr - ₹25 Cr',
    String businessAddress = '',
    String city = '',
    String state = '',
    bool mfaEnabled = true,
  }) async {
    _busy = true;
    notifyListeners();
    try {
      return await api.post(
        '/api/auth/register',
        data: {
          'accountType': 'vendor',
          'companyName': companyName.trim(),
          'authorizedSignatory': authorizedSignatory.trim(),
          'email': email.trim(),
          'phone': phone.trim(),
          'gstin': gstin.trim().toUpperCase(),
          'cinMsme': cinMsme.trim().toUpperCase(),
          'reraRegistration': reraRegistration.trim().toUpperCase(),
          'vendorType': vendorType,
          'vendorCategory': vendorCategory,
          'annualTurnover': annualTurnover,
          'businessAddress': businessAddress.trim(),
          'city': city.trim(),
          'state': state.trim(),
          'mfaEnabled': mfaEnabled,
          'agreeCode': true,
          'password': password,
          'confirmPassword': confirmPassword,
        },
        allowRefresh: false,
      );
    } finally {
      _busy = false;
      notifyListeners();
    }
  }

  Future<Map<String, dynamic>> verifyEmail({
    required String email,
    required String otp,
  }) => api.post(
    '/api/auth/verify-email',
    data: {'email': email.trim(), 'otp': otp.trim()},
    allowRefresh: false,
  );

  Future<Map<String, dynamic>> forgotPasswordRequest(String email) => api.post(
    '/api/auth/forgot-password',
    data: {'email': email.trim()},
    allowRefresh: false,
  );

  Future<Map<String, dynamic>> verifyResetOtp({
    required String email,
    required String otp,
  }) => api.post(
    '/api/auth/verify-otp',
    data: {'email': email.trim(), 'otp': otp.trim()},
    allowRefresh: false,
  );

  Future<Map<String, dynamic>> resetPassword({
    required String resetToken,
    required String newPassword,
    required String confirmNewPassword,
  }) => api.post(
    '/api/auth/reset-password',
    data: {
      'resetToken': resetToken,
      'newPassword': newPassword,
      'confirmNewPassword': confirmNewPassword,
    },
    allowRefresh: false,
  );

  Future<void> updateProfile(Map<String, dynamic> updates) async {
    await api.patch('/api/profile', data: updates);
    await refreshMe();
  }

  Future<void> changePassword({
    required String currentPassword,
    required String newPassword,
    required String confirmNewPassword,
  }) async {
    await api.post(
      '/api/auth/change-password',
      data: {
        'currentPassword': currentPassword,
        'newPassword': newPassword,
        'confirmNewPassword': confirmNewPassword,
      },
    );
    await refreshMe();
  }

  Future<void> logout() async {
    try {
      await api.post('/api/auth/logout', allowRefresh: false);
    } catch (_) {
      // Clear local session credentials even if server is offline.
    }
    await api.clearSession();
    _user = null;
    _profile = null;
    notifyListeners();
  }
}
