double _toDouble(dynamic v, [double fallback = 0]) {
  if (v is num) return v.toDouble();
  if (v is String) return double.tryParse(v) ?? fallback;
  return fallback;
}

int? _toIntNullable(dynamic v) {
  if (v is int) return v;
  if (v is num) return v.toInt();
  if (v is String) return int.tryParse(v);
  return null;
}

/// Curated showcase portfolio item from `/api/projects`.
class PortfolioProject {
  final String id;
  final String slug;
  final String category;
  final String title;
  final String tagline;
  final String location;
  final String units;
  final String area;
  final String floors;
  final String status;
  final String badge;
  final String image;
  final String blueprint;
  final List<String> highlights;

  const PortfolioProject({
    required this.id,
    required this.slug,
    required this.category,
    required this.title,
    required this.tagline,
    required this.location,
    required this.units,
    required this.area,
    required this.floors,
    required this.status,
    required this.badge,
    required this.image,
    required this.blueprint,
    required this.highlights,
  });

  factory PortfolioProject.fromJson(Map<String, dynamic> j) {
    final hl = j['highlights'];
    return PortfolioProject(
      id: j['id']?.toString() ?? '',
      slug: j['slug']?.toString() ?? '',
      category: j['category']?.toString() ?? '',
      title: j['title']?.toString() ?? '',
      tagline: j['tagline']?.toString() ?? '',
      location: j['location']?.toString() ?? '',
      units: j['units']?.toString() ?? '',
      area: j['area']?.toString() ?? '',
      floors: j['floors']?.toString() ?? '',
      status: j['status']?.toString() ?? '',
      badge: j['badge']?.toString() ?? '',
      image: j['image']?.toString() ?? j['image_url']?.toString() ?? '',
      blueprint: j['blueprint']?.toString() ?? '',
      highlights: hl is List ? hl.map((e) => e.toString()).toList() : const [],
    );
  }
}

class PropertyMediaItem {
  final String id;
  final String mediaType;
  final String url;
  final String? caption;
  final bool isPrimary;

  const PropertyMediaItem({
    required this.id,
    required this.mediaType,
    required this.url,
    this.caption,
    required this.isPrimary,
  });

  factory PropertyMediaItem.fromJson(Map<String, dynamic> j) {
    return PropertyMediaItem(
      id: j['id']?.toString() ?? '',
      mediaType: j['media_type']?.toString() ?? 'IMAGE',
      url: j['url']?.toString() ?? '',
      caption: j['caption']?.toString(),
      isPrimary: j['is_primary'] == true,
    );
  }
}

/// Verified Marketplace property listing from `/api/properties`, `/api/vendor/properties`, `/api/admin/properties`.
class PropertyItem {
  final String id;
  final String propertyCode;
  final String title;
  final String category;
  final String listingPurpose;
  final String propertyType;
  final String country;
  final String state;
  final String district;
  final String city;
  final String locality;
  final String? pincode;
  final String? fullAddress;
  final double? latitude;
  final double? longitude;
  final double totalArea;
  final String areaUnit;
  final String? plotDimensions;
  final String? facing;
  final int? bedrooms;
  final int? bathrooms;
  final String? floors;
  final String? constructionStatus;
  final double totalPrice;
  final double? pricePerSqft;
  final bool negotiable;
  final double? maintenanceCharges;
  final List<String> amenities;
  final String description;
  final List<String> highlights;
  final List<String> nearbyFacilities;
  final String status;
  final bool isFeatured;
  final int viewsCount;
  final int enquiryCount;
  final String vendorName;
  final String vendorCompany;
  final String? vendorType;
  final String? vendorRera;
  final String? vendorPhone;
  final String? primaryImage;
  final bool inWishlist;
  final String? rejectionReason;
  final List<PropertyMediaItem> media;
  final List<Map<String, String>> bookedSlots;

  const PropertyItem({
    required this.id,
    required this.propertyCode,
    required this.title,
    required this.category,
    required this.listingPurpose,
    required this.propertyType,
    required this.country,
    required this.state,
    required this.district,
    required this.city,
    required this.locality,
    this.pincode,
    this.fullAddress,
    this.latitude,
    this.longitude,
    required this.totalArea,
    required this.areaUnit,
    this.plotDimensions,
    this.facing,
    this.bedrooms,
    this.bathrooms,
    this.floors,
    this.constructionStatus,
    required this.totalPrice,
    this.pricePerSqft,
    required this.negotiable,
    this.maintenanceCharges,
    required this.amenities,
    required this.description,
    required this.highlights,
    required this.nearbyFacilities,
    required this.status,
    required this.isFeatured,
    required this.viewsCount,
    this.enquiryCount = 0,
    required this.vendorName,
    required this.vendorCompany,
    this.vendorType,
    this.vendorRera,
    this.vendorPhone,
    this.primaryImage,
    this.inWishlist = false,
    this.rejectionReason,
    this.media = const [],
    this.bookedSlots = const [],
  });

  static List<String> _strList(dynamic v) =>
      v is List ? v.map((e) => e.toString()).toList() : const [];

  factory PropertyItem.fromJson(Map<String, dynamic> j) {
    final mediaRaw = j['media'];
    final slotsRaw = j['booked_slots'];
    return PropertyItem(
      id: j['id']?.toString() ?? '',
      propertyCode: j['property_code']?.toString() ?? '',
      title: j['title']?.toString() ?? 'Untitled Property',
      category: j['category']?.toString() ?? '',
      listingPurpose: j['listing_purpose']?.toString() ?? 'SALE',
      propertyType: j['property_type']?.toString() ?? '',
      country: j['country']?.toString() ?? 'India',
      state: j['state']?.toString() ?? '',
      district: j['district']?.toString() ?? '',
      city: j['city']?.toString() ?? '',
      locality: j['locality']?.toString() ?? '',
      pincode: j['pincode']?.toString(),
      fullAddress: j['full_address']?.toString(),
      latitude: j['latitude'] != null ? _toDouble(j['latitude']) : null,
      longitude: j['longitude'] != null ? _toDouble(j['longitude']) : null,
      totalArea: _toDouble(j['total_area']),
      areaUnit: j['area_unit']?.toString() ?? 'Sq.Ft',
      plotDimensions: j['plot_dimensions']?.toString(),
      facing: j['facing']?.toString(),
      bedrooms: _toIntNullable(j['bedrooms']),
      bathrooms: _toIntNullable(j['bathrooms']),
      floors: j['floors']?.toString(),
      constructionStatus: j['construction_status']?.toString(),
      totalPrice: _toDouble(j['total_price']),
      pricePerSqft: j['price_per_sqft'] != null
          ? _toDouble(j['price_per_sqft'])
          : null,
      negotiable: j['negotiable'] == true,
      maintenanceCharges: j['maintenance_charges'] != null
          ? _toDouble(j['maintenance_charges'])
          : null,
      amenities: _strList(j['amenities']),
      description: j['description']?.toString() ?? '',
      highlights: _strList(j['highlights']),
      nearbyFacilities: _strList(j['nearby_facilities']),
      status: j['status']?.toString() ?? 'DRAFT',
      isFeatured: j['is_featured'] == true,
      viewsCount: _toIntNullable(j['views_count']) ?? 0,
      enquiryCount: _toIntNullable(j['enquiry_count']) ?? 0,
      vendorName: j['vendor_name']?.toString() ?? '',
      vendorCompany: j['vendor_company']?.toString() ?? '',
      vendorType: j['vendor_type']?.toString(),
      vendorRera: j['vendor_rera']?.toString(),
      vendorPhone: j['vendor_phone']?.toString(),
      primaryImage: j['primary_image']?.toString(),
      inWishlist: j['in_wishlist'] == true,
      rejectionReason: j['rejection_reason']?.toString(),
      media: mediaRaw is List
          ? mediaRaw
                .whereType<Map>()
                .map(
                  (m) => PropertyMediaItem.fromJson(
                    m.map((k, v) => MapEntry(k.toString(), v)),
                  ),
                )
                .toList()
          : const [],
      bookedSlots: slotsRaw is List
          ? slotsRaw
                .whereType<Map>()
                .map(
                  (s) => {
                    'scheduled_date': s['scheduled_date']?.toString() ?? '',
                    'time_slot': s['time_slot']?.toString() ?? '',
                  },
                )
                .toList()
          : const [],
    );
  }
}
