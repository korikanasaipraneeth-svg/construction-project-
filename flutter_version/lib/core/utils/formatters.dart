import 'package:intl/intl.dart';

/// Shared Indian real-estate currency, date, and form validation utilities.
class Formatters {
  static String currency(num? amount) {
    if (amount == null) return '—';
    final value = amount.toDouble();
    if (value >= 10000000) {
      return '₹${(value / 10000000).toStringAsFixed(2)} Cr';
    }
    if (value >= 100000) {
      return '₹${(value / 100000).toStringAsFixed(2)} L';
    }
    final fmt = NumberFormat.currency(
      locale: 'en_IN',
      symbol: '₹',
      decimalDigits: 0,
    );
    return fmt.format(value);
  }

  static String shortDate(String? raw) {
    if (raw == null || raw.isEmpty) return '—';
    final dt = DateTime.tryParse(raw);
    if (dt == null) return raw;
    return DateFormat('dd MMM yyyy').format(dt.toLocal());
  }

  static String dateTime(String? raw) {
    if (raw == null || raw.isEmpty) return '—';
    final dt = DateTime.tryParse(raw);
    if (dt == null) return raw;
    return DateFormat('dd MMM yyyy, hh:mm a').format(dt.toLocal());
  }
}

class InputValidators {
  static final RegExp _emailRe = RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$');
  static final RegExp _phoneRe = RegExp(r'^[+\d\s\-()]{7,24}$');
  static final RegExp _gstinRe = RegExp(
    r'^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$',
  );

  static String? email(String? v) {
    final s = (v ?? '').trim();
    if (s.isEmpty) return 'Email address is required.';
    if (!_emailRe.hasMatch(s)) return 'Enter a valid email address.';
    return null;
  }

  static String? phone(String? v) {
    final s = (v ?? '').trim();
    if (s.isEmpty) return 'Phone number is required.';
    if (!_phoneRe.hasMatch(s)) return 'Enter a valid contact phone number.';
    return null;
  }

  static String? gstin(String? v) {
    final s = (v ?? '').trim().toUpperCase();
    if (!_gstinRe.hasMatch(s)) {
      return 'GSTIN must be 15 chars (e.g. 29ABCDE1234F1Z5).';
    }
    return null;
  }

  static String? strongPassword(String? v) {
    final s = v ?? '';
    if (s.length < 10) return 'Minimum 10 characters required.';
    if (s.length > 128) return 'Password must not exceed 128 characters.';
    if (!RegExp(r'[a-z]').hasMatch(s)) return 'Include a lowercase letter.';
    if (!RegExp(r'[A-Z]').hasMatch(s)) return 'Include an uppercase letter.';
    if (!RegExp(r'[0-9]').hasMatch(s)) return 'Include at least one digit.';
    if (!RegExp(r'[^A-Za-z0-9]').hasMatch(s)) {
      return 'Include at least one special character.';
    }
    return null;
  }

  static String? requiredText(String? v, String label, {int min = 2}) {
    final s = (v ?? '').trim();
    if (s.length < min) return '$label must be at least $min characters.';
    return null;
  }
}
