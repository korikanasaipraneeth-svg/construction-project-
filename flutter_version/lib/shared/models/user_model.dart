/// Authenticated user, role, permissions, and vendor approval status model.
class UserModel {
  final String id;
  final String email;
  final String accountType;
  final String role;
  final String fullName;
  final String? phone;
  final String? avatarUrl;
  final String? address;
  final String? city;
  final String? state;
  final String? pincode;
  final bool emailVerified;
  final bool isActive;
  final bool mfaEnabled;
  final List<String> permissions;
  final String? vendorApprovalStatus;
  final String? vendorRejectionReason;
  final String? vendorCompanyName;
  final int unreadNotifications;
  final int pendingConnectionRequests;

  const UserModel({
    required this.id,
    required this.email,
    required this.accountType,
    required this.role,
    required this.fullName,
    this.phone,
    this.avatarUrl,
    this.address,
    this.city,
    this.state,
    this.pincode,
    required this.emailVerified,
    required this.isActive,
    required this.mfaEnabled,
    required this.permissions,
    this.vendorApprovalStatus,
    this.vendorRejectionReason,
    this.vendorCompanyName,
    this.unreadNotifications = 0,
    this.pendingConnectionRequests = 0,
  });

  bool get isAdmin => role == 'admin';
  bool get isVendor => role == 'vendor';
  bool get isCustomer => role == 'customer' || (!isAdmin && !isVendor);
  bool get isApprovedVendor => isVendor && vendorApprovalStatus == 'APPROVED';

  factory UserModel.fromJson(Map<String, dynamic> json) {
    final permsRaw = json['permissions'];
    final perms = permsRaw is List
        ? permsRaw.map((e) => e.toString()).toList()
        : <String>[];
    return UserModel(
      id: json['id']?.toString() ?? '',
      email: json['email']?.toString() ?? '',
      accountType: json['accountType']?.toString() ?? 'customer',
      role: json['role']?.toString() ?? 'customer',
      fullName: json['fullName']?.toString() ?? 'User',
      phone: json['phone']?.toString(),
      avatarUrl: json['avatarUrl']?.toString(),
      address: json['address']?.toString(),
      city: json['city']?.toString(),
      state: json['state']?.toString(),
      pincode: json['pincode']?.toString(),
      emailVerified: json['emailVerified'] == true,
      isActive: json['isActive'] != false,
      mfaEnabled: json['mfaEnabled'] == true,
      permissions: perms,
      vendorApprovalStatus: json['vendorApprovalStatus']?.toString(),
      vendorRejectionReason: json['vendorRejectionReason']?.toString(),
      vendorCompanyName: json['vendorCompanyName']?.toString(),
      unreadNotifications: (json['unreadNotifications'] as num?)?.toInt() ?? 0,
      pendingConnectionRequests:
          (json['pendingConnectionRequests'] as num?)?.toInt() ?? 0,
    );
  }
}

class AuthLoginOutcome {
  final bool mfaRequired;
  final String? challengeToken;
  final String? email;
  final String? message;
  final UserModel? user;

  const AuthLoginOutcome({
    required this.mfaRequired,
    this.challengeToken,
    this.email,
    this.message,
    this.user,
  });
}
