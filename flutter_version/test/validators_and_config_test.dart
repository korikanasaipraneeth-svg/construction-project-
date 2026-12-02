import 'package:anuradha_construction/core/config/app_config.dart';
import 'package:anuradha_construction/core/utils/formatters.dart';
import 'package:anuradha_construction/shared/models/mediator_models.dart';
import 'package:anuradha_construction/shared/models/property_model.dart';
import 'package:anuradha_construction/shared/models/user_model.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('AppConfig URL & HTTPS enforcement', () {
    test('allows https remote hosts in release mode', () {
      expect(
        AppConfig.validateBaseUrl(
          'https://anuradhaconstruction.example.com',
          isRelease: true,
        ),
        isNull,
      );
    });

    test('blocks plain http remote hosts in release mode', () {
      expect(
        AppConfig.validateBaseUrl(
          'http://staging.example.com:3000',
          isRelease: true,
        ),
        isNotNull,
      );
    });

    test('allows local dev emulator loopback in debug mode', () {
      expect(
        AppConfig.validateBaseUrl('http://10.0.2.2:3000', isRelease: false),
        isNull,
      );
    });

    test('resolves relative media URLs cleanly', () {
      expect(
        AppConfig.resolveMediaUrl(
          '/uploads/villa.jpg',
          'https://api.example.com/',
        ),
        'https://api.example.com/uploads/villa.jpg',
      );
    });
  });

  group('InputValidators', () {
    test('validates GSTIN format', () {
      expect(InputValidators.gstin('29ABCDE1234F1Z5'), isNull);
      expect(InputValidators.gstin('INVALID'), isNotNull);
    });

    test('enforces strong password rules', () {
      expect(InputValidators.strongPassword('short1!A'), isNotNull);
      expect(InputValidators.strongPassword('Weakpassword1'), isNotNull);
      expect(InputValidators.strongPassword('Anuradha@2026!'), isNull);
    });
  });

  group('Formatters', () {
    test('formats Indian Crore and Lakh values', () {
      expect(Formatters.currency(25000000), '₹2.50 Cr');
      expect(Formatters.currency(6500000), '₹65.00 L');
    });
  });

  group('Model deserialization & Privacy invariants', () {
    test('UserModel enforces approved vendor gate helper', () {
      final pendingVendor = UserModel.fromJson({
        'id': 'u1',
        'email': 'v@test.com',
        'role': 'vendor',
        'fullName': 'Test Builder',
        'vendorApprovalStatus': 'PENDING_APPROVAL',
        'permissions': <String>[],
      });
      final approvedVendor = UserModel.fromJson({
        'id': 'u2',
        'email': 'v2@test.com',
        'role': 'vendor',
        'fullName': 'Approved Builder',
        'vendorApprovalStatus': 'APPROVED',
        'permissions': <String>['property:create'],
      });

      expect(pendingVendor.isVendor, isTrue);
      expect(pendingVendor.isApprovedVendor, isFalse);
      expect(approvedVendor.isApprovedVendor, isTrue);
    });

    test('MediatorSummary preserves server-hidden contact details', () {
      final med = MediatorSummary.fromJson({
        'userId': 'm1',
        'mediatorCode': 'MED-1234',
        'displayName': 'Rao Builders',
        'companyName': 'Rao Associates',
        'connectionStatus': 'CONNECT',
        'contactInfo': {
          'privacyPolicy': 'COLLABORATION_ONLY',
          'email': null,
          'phone': null,
        },
      });
      expect(med.contactInfo.isVisible, isFalse);
      expect(med.contactInfo.email, isNull);
      expect(med.contactInfo.phone, isNull);
    });

    test('PropertyItem handles string/num price fields safely', () {
      final prop = PropertyItem.fromJson({
        'id': 'p1',
        'property_code': 'PRP-2026-01',
        'title': 'Aurelia Sky Villa',
        'category': 'Villas',
        'listing_purpose': 'SALE',
        'property_type': 'Villa',
        'city': 'Hyderabad',
        'locality': 'Jubilee Hills',
        'total_area': '3200',
        'total_price': '45000000',
        'status': 'PUBLISHED',
      });
      expect(prop.totalArea, 3200);
      expect(prop.totalPrice, 45000000);
    });
  });
}
