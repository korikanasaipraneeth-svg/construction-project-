import 'package:dio/dio.dart';

import '../../core/network/api_client.dart';
import '../models/marketplace_models.dart';
import '../models/mediator_models.dart';
import '../models/property_model.dart';

/// Unified API service covering Public, Buyer, Vendor, Mediator, Document, and Admin endpoints.
class MarketplaceService {
  final ApiClient api;

  MarketplaceService(this.api);

  List<Map<String, dynamic>> _listOfMaps(dynamic raw) {
    if (raw is! List) return const [];
    return raw
        .whereType<Map>()
        .map((m) => m.map((k, v) => MapEntry(k.toString(), v)))
        .toList();
  }

  // ── PUBLIC SHOWCASE & MARKETPLACE ──

  Future<List<PortfolioProject>> fetchPortfolioProjects({
    String? category,
    String? q,
  }) async {
    final res = await api.get(
      '/api/projects',
      queryParameters: {
        if (category != null && category != 'All') 'category': category,
        if (q != null && q.trim().isNotEmpty) 'q': q.trim(),
      },
      allowRefresh: false,
    );
    return _listOfMaps(res['projects']).map(PortfolioProject.fromJson).toList();
  }

  Future<({List<PropertyItem> properties, int total})> fetchProperties({
    String? q,
    String? location,
    String? category,
    String? listingPurpose,
    String? sort,
    String? minPrice,
    String? maxPrice,
    String? bedrooms,
    bool featured = false,
    int page = 1,
    int limit = 16,
  }) async {
    final res = await api.get(
      '/api/properties',
      queryParameters: {
        if (q != null && q.trim().isNotEmpty) 'q': q.trim(),
        if (location != null && location.trim().isNotEmpty)
          'location': location.trim(),
        if (category != null && category != 'All') 'category': category,
        if (listingPurpose != null && listingPurpose != 'ALL')
          'listingPurpose': listingPurpose,
        if (sort != null && sort.isNotEmpty) 'sort': sort,
        if (minPrice != null && minPrice.trim().isNotEmpty)
          'minPrice': minPrice.trim(),
        if (maxPrice != null && maxPrice.trim().isNotEmpty)
          'maxPrice': maxPrice.trim(),
        if (bedrooms != null && bedrooms.trim().isNotEmpty)
          'bedrooms': bedrooms.trim(),
        if (featured) 'featured': 'true',
        'page': page,
        'limit': limit,
      },
    );
    final items = _listOfMaps(
      res['properties'],
    ).map(PropertyItem.fromJson).toList();
    final total =
        (res['pagination'] is Map ? res['pagination']['total'] as num? : null)
            ?.toInt() ??
        items.length;
    return (properties: items, total: total);
  }

  Future<PropertyItem> fetchPropertyDetail(String id) async {
    final res = await api.get('/api/properties/$id');
    final raw =
        (res['property'] as Map?)?.map((k, v) => MapEntry(k.toString(), v)) ??
        <String, dynamic>{};
    return PropertyItem.fromJson(raw);
  }

  Future<Map<String, dynamic>> submitConsultation({
    required String name,
    required String email,
    String phone = '',
    required String projectName,
    required String consultationType,
    String message = '',
  }) => api.post(
    '/api/consultations',
    data: {
      'name': name.trim(),
      'email': email.trim(),
      if (phone.trim().isNotEmpty) 'phone': phone.trim(),
      'projectName': projectName.trim(),
      'consultationType': consultationType,
      'message': message.trim(),
    },
  );

  // ── BUYER (USER) WORKFLOWS ──

  Future<Map<String, dynamic>> fetchUserDashboard() =>
      api.get('/api/user/dashboard');

  Future<List<PropertyItem>> fetchWishlist() async {
    final res = await api.get('/api/user/wishlist');
    return _listOfMaps(res['items']).map(PropertyItem.fromJson).toList();
  }

  Future<void> addToWishlist(String propertyId) =>
      api.post('/api/user/wishlist', data: {'propertyId': propertyId});

  Future<void> removeFromWishlist(String propertyId) =>
      api.delete('/api/user/wishlist/$propertyId');

  Future<List<EnquiryItem>> fetchUserEnquiries() async {
    final res = await api.get('/api/user/enquiries');
    return _listOfMaps(res['enquiries']).map(EnquiryItem.fromJson).toList();
  }

  Future<void> createEnquiry({
    required String propertyId,
    required String subject,
    required String message,
  }) => api.post(
    '/api/user/enquiries',
    data: {
      'propertyId': propertyId,
      'subject': subject.trim(),
      'message': message.trim(),
    },
  );

  Future<List<EnquiryMessageItem>> fetchUserEnquiryThread(
    String enquiryId,
  ) async {
    final res = await api.get('/api/user/enquiries/$enquiryId');
    return _listOfMaps(
      res['messages'],
    ).map(EnquiryMessageItem.fromJson).toList();
  }

  Future<void> replyUserEnquiry(String enquiryId, String message) =>
      api.post('/api/user/enquiries/$enquiryId', data: {'message': message});

  Future<void> withdrawEnquiry(String enquiryId) => api.patch(
    '/api/user/enquiries/$enquiryId',
    data: {'status': 'WITHDRAWN'},
  );

  Future<List<AppointmentItem>> fetchUserAppointments() async {
    final res = await api.get('/api/user/appointments');
    return _listOfMaps(
      res['appointments'],
    ).map(AppointmentItem.fromJson).toList();
  }

  Future<void> bookAppointment({
    required String propertyId,
    required String scheduledDate,
    required String timeSlot,
    String visitMessage = '',
  }) => api.post(
    '/api/user/appointments',
    data: {
      'propertyId': propertyId,
      'scheduledDate': scheduledDate,
      'timeSlot': timeSlot,
      'visitMessage': visitMessage.trim(),
    },
  );

  Future<void> updateUserAppointment(
    String id, {
    required String action,
    String? scheduledDate,
    String? timeSlot,
    String? note,
  }) => api.patch(
    '/api/user/appointments/$id',
    data: {
      'action': action,
      'scheduledDate': ?scheduledDate,
      'timeSlot': ?timeSlot,
      if (note != null) 'note': note.trim(),
    },
  );

  Future<List<BookingItem>> fetchUserBookings() async {
    final res = await api.get('/api/user/bookings');
    return _listOfMaps(res['bookings']).map(BookingItem.fromJson).toList();
  }

  Future<void> createBooking({
    required String propertyId,
    double? tokenAmount,
    String buyerNotes = '',
  }) => api.post(
    '/api/user/bookings',
    data: {
      'propertyId': propertyId,
      if (tokenAmount != null && tokenAmount > 0) 'tokenAmount': tokenAmount,
      'buyerNotes': buyerNotes.trim(),
    },
  );

  Future<void> cancelUserBooking(String id, String reason) => api.patch(
    '/api/user/bookings/$id',
    data: {'status': 'CANCELLED', 'cancellationReason': reason.trim()},
  );

  // ── SHARED NOTIFICATIONS, QUERIES & DOCUMENTS ──

  Future<List<NotificationItem>> fetchNotifications() async {
    final res = await api.get('/api/notifications');
    return _listOfMaps(
      res['notifications'],
    ).map(NotificationItem.fromJson).toList();
  }

  Future<void> markNotificationsRead({String? id, bool markAll = false}) =>
      api.patch(
        '/api/notifications',
        data: {'id': ?id, if (markAll) 'markAll': true},
      );

  Future<List<Map<String, dynamic>>> fetchSupportQueries() async {
    final res = await api.get('/api/queries');
    return _listOfMaps(res['queries']);
  }

  Future<void> submitSupportQuery({
    required String category,
    required String subject,
    required String description,
    String priority = 'MEDIUM',
  }) => api.post(
    '/api/queries',
    data: {
      'category': category,
      'subject': subject.trim(),
      'description': description.trim(),
      'priority': priority,
    },
  );

  Future<List<DocumentItem>> fetchDocuments() async {
    final res = await api.get('/api/documents');
    return _listOfMaps(res['documents']).map(DocumentItem.fromJson).toList();
  }

  Future<DocumentItem> uploadDocument({
    required String filePath,
    required String fileName,
    required String category,
  }) async {
    final formData = FormData.fromMap({
      'category': category,
      'file': await MultipartFile.fromFile(filePath, filename: fileName),
    });
    final res = await api.post('/api/documents', data: formData);
    final raw =
        (res['document'] as Map?)?.map((k, v) => MapEntry(k.toString(), v)) ??
        <String, dynamic>{};
    return DocumentItem.fromJson(raw);
  }

  // ── VENDOR / PENDING APPROVAL / MEDIATOR ──

  Future<Map<String, dynamic>> fetchVendorPendingStatus() =>
      api.get('/api/vendor/status');

  Future<void> resubmitVendorApplication(String note) =>
      api.post('/api/vendor/status', data: {'note': note.trim()});

  Future<Map<String, dynamic>> fetchVendorDashboard() =>
      api.get('/api/vendor/dashboard');

  Future<List<PropertyItem>> fetchVendorProperties({
    String? status,
    String? q,
  }) async {
    final res = await api.get(
      '/api/vendor/properties',
      queryParameters: {
        if (status != null && status != 'ALL') 'status': status,
        if (q != null && q.trim().isNotEmpty) 'q': q.trim(),
      },
    );
    return _listOfMaps(res['properties']).map(PropertyItem.fromJson).toList();
  }

  Future<Map<String, dynamic>> saveVendorProperty(
    Map<String, dynamic> payload, {
    String? editingId,
  }) => editingId == null
      ? api.post('/api/vendor/properties', data: payload)
      : api.patch('/api/vendor/properties/$editingId', data: payload);

  Future<void> deleteVendorProperty(String id) =>
      api.delete('/api/vendor/properties/$id');

  Future<List<LeadItem>> fetchVendorLeads({String? status, String? q}) async {
    final res = await api.get(
      '/api/vendor/leads',
      queryParameters: {
        if (status != null && status != 'ALL') 'status': status,
        if (q != null && q.trim().isNotEmpty) 'q': q.trim(),
      },
    );
    return _listOfMaps(res['leads']).map(LeadItem.fromJson).toList();
  }

  Future<Map<String, dynamic>> fetchVendorLeadDetail(String leadId) =>
      api.get('/api/vendor/leads/$leadId');

  Future<void> updateVendorLead(String leadId, Map<String, dynamic> data) =>
      api.patch('/api/vendor/leads/$leadId', data: data);

  Future<void> replyVendorLead(String leadId, String message) =>
      api.post('/api/vendor/leads/$leadId', data: {'message': message.trim()});

  Future<List<AppointmentItem>> fetchVendorAppointments({
    String? status,
  }) async {
    final res = await api.get(
      '/api/vendor/appointments',
      queryParameters: {
        if (status != null && status != 'ALL') 'status': status,
      },
    );
    return _listOfMaps(
      res['appointments'],
    ).map(AppointmentItem.fromJson).toList();
  }

  Future<void> actOnVendorAppointment(
    String id, {
    required String action,
    String? scheduledDate,
    String? timeSlot,
    String? note,
  }) => api.patch(
    '/api/vendor/appointments/$id',
    data: {
      'action': action,
      'scheduledDate': ?scheduledDate,
      'timeSlot': ?timeSlot,
      if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
    },
  );

  Future<List<BookingItem>> fetchVendorBookings() async {
    final res = await api.get('/api/vendor/bookings');
    return _listOfMaps(res['bookings']).map(BookingItem.fromJson).toList();
  }

  Future<void> updateVendorBookingStatus(String id, String status) =>
      api.patch('/api/vendor/bookings/$id', data: {'status': status});

  Future<Map<String, dynamic>> fetchVendorAnalytics() =>
      api.get('/api/vendor/analytics');

  Future<Map<String, dynamic>> fetchMediatorLocations({
    String? state,
    String? district,
    String? city,
  }) => api.get(
    '/api/vendor/locations',
    queryParameters: {
      if (state != null && state.isNotEmpty) 'state': state,
      if (district != null && district.isNotEmpty) 'district': district,
      if (city != null && city.isNotEmpty) 'city': city,
    },
  );

  Future<void> updateWorkingLocations(List<String> ids) =>
      api.patch('/api/vendor/locations', data: {'workingLocationIds': ids});

  Future<Map<String, dynamic>> fetchMediatorProfileSettings() =>
      api.get('/api/vendor/mediator-profile');

  Future<void> updateMediatorProfileSettings(Map<String, dynamic> data) =>
      api.patch('/api/vendor/mediator-profile', data: data);

  Future<List<MediatorSummary>> discoverMediators({
    String? q,
    String? state,
    String? district,
    String? city,
    String? area,
    String? specialization,
    bool verifiedOnly = false,
  }) async {
    final res = await api.get(
      '/api/vendor/mediators',
      queryParameters: {
        if (q != null && q.trim().isNotEmpty) 'q': q.trim(),
        if (state != null && state.isNotEmpty) 'state': state,
        if (district != null && district.isNotEmpty) 'district': district,
        if (city != null && city.isNotEmpty) 'city': city,
        if (area != null && area.isNotEmpty) 'area': area,
        if (specialization != null && specialization != 'ALL')
          'specialization': specialization,
        if (verifiedOnly) 'verifiedOnly': 'true',
      },
    );
    return _listOfMaps(res['mediators']).map(MediatorSummary.fromJson).toList();
  }

  Future<Map<String, dynamic>> fetchMediatorDetail(String userId) =>
      api.get('/api/vendor/mediators/$userId');

  Future<List<MediatorSummary>> fetchAcceptedConnections() async {
    final res = await api.get('/api/vendor/connections');
    return _listOfMaps(
      res['connections'],
    ).map(MediatorSummary.fromJson).toList();
  }

  Future<void> sendConnectionRequest(String recipientId, {String? message}) =>
      api.post(
        '/api/vendor/connections',
        data: {
          'recipientId': recipientId,
          if (message != null && message.trim().isNotEmpty)
            'message': message.trim(),
        },
      );

  Future<Map<String, dynamic>> fetchConnectionRequests({
    String box = 'incoming',
  }) => api.get(
    '/api/vendor/connections/requests',
    queryParameters: {'box': box},
  );

  Future<void> actOnConnection(String connectionId, String action) => api.patch(
    '/api/vendor/connections/$connectionId',
    data: {'action': action},
  );

  Future<List<CollaborationItem>> fetchCollaborations({
    String box = 'all',
  }) async {
    final res = await api.get(
      '/api/vendor/collaborations',
      queryParameters: {'box': box},
    );
    return _listOfMaps(
      res['collaborations'],
    ).map(CollaborationItem.fromJson).toList();
  }

  Future<void> requestPropertyCollaboration({
    required String propertyId,
    required String buyerRequirement,
    String purpose = 'Buyer Match',
    String buyerBudgetRange = '',
  }) => api.post(
    '/api/vendor/collaborations',
    data: {
      'propertyId': propertyId,
      'purpose': purpose,
      'buyerRequirement': buyerRequirement.trim(),
      if (buyerBudgetRange.trim().isNotEmpty)
        'buyerBudgetRange': buyerBudgetRange.trim(),
    },
  );

  Future<Map<String, dynamic>> fetchCollaborationDetail(String id) =>
      api.get('/api/vendor/collaborations/$id');

  Future<void> actOnCollaboration(
    String id, {
    required String action,
    bool? shareOwnerContact,
  }) => api.patch(
    '/api/vendor/collaborations/$id',
    data: {'action': action, 'shareOwnerContact': ?shareOwnerContact},
  );

  Future<void> postCollaborationActivity(
    String id, {
    required String content,
    String? documentId,
  }) => api.post(
    '/api/vendor/collaborations/$id/activities',
    data: {
      'activityType': documentId != null ? 'DOCUMENT_SHARE' : 'MESSAGE',
      'content': content.trim(),
      'documentId': ?documentId,
    },
  );

  // ── ADMIN GOVERNANCE & OVERSIGHT ──

  Future<Map<String, dynamic>> fetchAdminDashboard() =>
      api.get('/api/admin/dashboard');

  Future<List<Map<String, dynamic>>> fetchAdminUsers({
    String? q,
    String? role,
    String? status,
  }) async {
    final res = await api.get(
      '/api/admin/users',
      queryParameters: {
        if (q != null && q.trim().isNotEmpty) 'q': q.trim(),
        if (role != null && role != 'ALL') 'role': role,
        if (status != null && status != 'ALL') 'status': status,
      },
    );
    return _listOfMaps(res['users']);
  }

  Future<void> updateAdminUser(String id, Map<String, dynamic> data) =>
      api.patch('/api/admin/users/$id', data: data);

  Future<List<Map<String, dynamic>>> fetchAdminVendors({
    String status = 'ALL',
    String? q,
  }) async {
    final res = await api.get(
      '/api/admin/vendors',
      queryParameters: {
        'status': status,
        if (q != null && q.trim().isNotEmpty) 'q': q.trim(),
      },
    );
    return _listOfMaps(res['vendors']);
  }

  Future<Map<String, dynamic>> fetchAdminVendorDetail(String id) =>
      api.get('/api/admin/vendors/$id');

  Future<void> actOnAdminVendor(
    String id, {
    required String action,
    String? reason,
  }) => api.patch(
    '/api/admin/vendors/$id',
    data: {
      'action': action,
      if (reason != null && reason.trim().isNotEmpty) 'reason': reason.trim(),
    },
  );

  Future<List<PropertyItem>> fetchAdminProperties({
    String tab = 'ALL',
    String? q,
  }) async {
    final res = await api.get(
      '/api/admin/properties',
      queryParameters: {
        'tab': tab,
        if (q != null && q.trim().isNotEmpty) 'q': q.trim(),
      },
    );
    return _listOfMaps(res['properties']).map(PropertyItem.fromJson).toList();
  }

  Future<void> actOnAdminProperty(
    String id, {
    required String action,
    String? reason,
  }) => api.patch(
    '/api/admin/properties/$id',
    data: {
      'action': action,
      if (reason != null && reason.trim().isNotEmpty) 'reason': reason.trim(),
    },
  );

  Future<List<EnquiryItem>> fetchAdminEnquiries({String? status}) async {
    final res = await api.get(
      '/api/admin/enquiries',
      queryParameters: {
        if (status != null && status != 'ALL') 'status': status,
      },
    );
    return _listOfMaps(res['enquiries']).map(EnquiryItem.fromJson).toList();
  }

  Future<List<AppointmentItem>> fetchAdminAppointments({String? status}) async {
    final res = await api.get(
      '/api/admin/appointments',
      queryParameters: {
        if (status != null && status != 'ALL') 'status': status,
      },
    );
    return _listOfMaps(
      res['appointments'],
    ).map(AppointmentItem.fromJson).toList();
  }

  Future<List<BookingItem>> fetchAdminBookings({String? status}) async {
    final res = await api.get(
      '/api/admin/bookings',
      queryParameters: {
        if (status != null && status != 'ALL') 'status': status,
      },
    );
    return _listOfMaps(res['bookings']).map(BookingItem.fromJson).toList();
  }

  Future<void> toggleAdminBookingDispute(String id, bool disputeFlag) =>
      api.patch('/api/admin/bookings/$id', data: {'disputeFlag': disputeFlag});

  Future<List<Map<String, dynamic>>> fetchAdminQueries({String? status}) async {
    final res = await api.get(
      '/api/admin/queries',
      queryParameters: {
        if (status != null && status != 'ALL') 'status': status,
      },
    );
    return _listOfMaps(res['queries']);
  }

  Future<void> updateAdminQuery(String id, Map<String, dynamic> data) =>
      api.patch('/api/admin/queries/$id', data: data);

  Future<Map<String, dynamic>> fetchAdminAnalytics() =>
      api.get('/api/admin/analytics');

  Future<Map<String, dynamic>> fetchAdminSettings() =>
      api.get('/api/admin/settings');

  Future<void> updateAdminSetting(String key, Map<String, dynamic> value) =>
      api.patch('/api/admin/settings', data: {'key': key, 'value': value});

  Future<List<Map<String, dynamic>>> fetchAdminAuditLogs({
    String? severity,
    int limit = 100,
  }) async {
    final res = await api.get(
      '/api/admin/audit-logs',
      queryParameters: {
        if (severity != null && severity != 'ALL') 'severity': severity,
        'limit': limit,
      },
    );
    return _listOfMaps(res['logs']);
  }
}
