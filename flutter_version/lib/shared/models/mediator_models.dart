/// Models for the Mediator Network, Working Locations, Connections & Property Collaborations.
/// Contact fields remain null/hidden unless server authorization rules are satisfied.
class WorkingLocation {
  final String id;
  final String state;
  final String district;
  final String city;
  final String area;
  final String? locality;
  final bool isPrimary;

  const WorkingLocation({
    required this.id,
    required this.state,
    required this.district,
    required this.city,
    required this.area,
    this.locality,
    this.isPrimary = false,
  });

  String get displayLabel => '$area, $city ($state)';

  factory WorkingLocation.fromJson(Map<String, dynamic> j) => WorkingLocation(
    id: (j['location_id'] ?? j['id'])?.toString() ?? '',
    state: j['state']?.toString() ?? '',
    district: j['district']?.toString() ?? '',
    city: j['city']?.toString() ?? '',
    area: j['area']?.toString() ?? '',
    locality: j['locality']?.toString(),
    isPrimary: j['is_primary'] == true,
  );
}

class ContactPrivacyEnvelope {
  final String privacyPolicy;
  final String? email;
  final String? phone;
  final String? businessAddress;

  const ContactPrivacyEnvelope({
    required this.privacyPolicy,
    this.email,
    this.phone,
    this.businessAddress,
  });

  bool get isVisible => email != null || phone != null;

  factory ContactPrivacyEnvelope.fromJson(Map<String, dynamic>? j) {
    if (j == null) {
      return const ContactPrivacyEnvelope(privacyPolicy: 'HIDDEN');
    }
    return ContactPrivacyEnvelope(
      privacyPolicy: j['privacyPolicy']?.toString() ?? 'HIDDEN',
      email: j['email']?.toString(),
      phone: j['phone']?.toString(),
      businessAddress: j['businessAddress']?.toString(),
    );
  }
}

class MediatorSummary {
  final String userId;
  final String mediatorCode;
  final String displayName;
  final String companyName;
  final String vendorType;
  final String vendorCategory;
  final int experienceYears;
  final List<String> specializations;
  final bool identityVerified;
  final String bio;
  final int activeListingCount;
  final String connectionStatus;
  final String? connectionId;
  final List<WorkingLocation> workingLocations;
  final ContactPrivacyEnvelope contactInfo;

  const MediatorSummary({
    required this.userId,
    required this.mediatorCode,
    required this.displayName,
    required this.companyName,
    required this.vendorType,
    required this.vendorCategory,
    required this.experienceYears,
    required this.specializations,
    required this.identityVerified,
    required this.bio,
    required this.activeListingCount,
    required this.connectionStatus,
    this.connectionId,
    required this.workingLocations,
    required this.contactInfo,
  });

  factory MediatorSummary.fromJson(Map<String, dynamic> j) {
    final specs = j['specializations'];
    final locs = j['workingLocations'];
    return MediatorSummary(
      userId: j['userId']?.toString() ?? '',
      mediatorCode: j['mediatorCode']?.toString() ?? '',
      displayName: j['displayName']?.toString() ?? '',
      companyName: j['companyName']?.toString() ?? '',
      vendorType: j['vendorType']?.toString() ?? '',
      vendorCategory: j['vendorCategory']?.toString() ?? '',
      experienceYears: (j['experienceYears'] as num?)?.toInt() ?? 0,
      specializations: specs is List
          ? specs.map((e) => e.toString()).toList()
          : const [],
      identityVerified: j['identityVerified'] == true,
      bio: j['bio']?.toString() ?? '',
      activeListingCount: (j['activeListingCount'] as num?)?.toInt() ?? 0,
      connectionStatus: j['connectionStatus']?.toString() ?? 'NONE',
      connectionId: j['connectionId']?.toString(),
      workingLocations: locs is List
          ? locs
                .whereType<Map>()
                .map(
                  (l) => WorkingLocation.fromJson(
                    l.map((k, v) => MapEntry(k.toString(), v)),
                  ),
                )
                .toList()
          : const [],
      contactInfo: ContactPrivacyEnvelope.fromJson(
        j['contactInfo'] is Map
            ? (j['contactInfo'] as Map).map((k, v) => MapEntry(k.toString(), v))
            : null,
      ),
    );
  }
}

class CollaborationItem {
  final String id;
  final String collaborationCode;
  final String propertyId;
  final String propertyTitle;
  final String propertyCode;
  final String propertyCity;
  final String propertyLocality;
  final double propertyPrice;
  final String status;
  final String purpose;
  final String buyerRequirement;
  final String? buyerBudgetRange;
  final String roleInCollaboration;
  final String partnerDisplay;
  final String createdAt;

  const CollaborationItem({
    required this.id,
    required this.collaborationCode,
    required this.propertyId,
    required this.propertyTitle,
    required this.propertyCode,
    required this.propertyCity,
    required this.propertyLocality,
    required this.propertyPrice,
    required this.status,
    required this.purpose,
    required this.buyerRequirement,
    this.buyerBudgetRange,
    required this.roleInCollaboration,
    required this.partnerDisplay,
    required this.createdAt,
  });

  factory CollaborationItem.fromJson(Map<String, dynamic> j) {
    final role = j['roleInCollaboration']?.toString() ?? 'REQUESTER';
    final partner = role == 'OWNER'
        ? '${j['requester_name'] ?? ''} (${j['requester_company'] ?? ''})'
        : '${j['owner_name'] ?? ''} (${j['owner_company'] ?? ''})';
    final rawPrice = j['property_price'];
    return CollaborationItem(
      id: j['id']?.toString() ?? '',
      collaborationCode: j['collaboration_code']?.toString() ?? '',
      propertyId: j['property_id']?.toString() ?? '',
      propertyTitle: j['property_title']?.toString() ?? '',
      propertyCode: j['property_code']?.toString() ?? '',
      propertyCity: j['property_city']?.toString() ?? '',
      propertyLocality: j['property_locality']?.toString() ?? '',
      propertyPrice: rawPrice is num
          ? rawPrice.toDouble()
          : double.tryParse(rawPrice?.toString() ?? '') ?? 0,
      status: j['status']?.toString() ?? 'PENDING',
      purpose: j['purpose']?.toString() ?? '',
      buyerRequirement: j['buyer_requirement']?.toString() ?? '',
      buyerBudgetRange: j['buyer_budget_range']?.toString(),
      roleInCollaboration: role,
      partnerDisplay: partner,
      createdAt: j['created_at']?.toString() ?? '',
    );
  }
}
