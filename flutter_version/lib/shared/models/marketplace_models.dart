class EnquiryItem {
  final String id;
  final String enquiryCode;
  final String propertyId;
  final String propertyTitle;
  final String subject;
  final String status;
  final String vendorName;
  final String? vendorCompany;
  final String? buyerName;
  final String? lastResponsePreview;
  final String createdAt;

  const EnquiryItem({
    required this.id,
    required this.enquiryCode,
    required this.propertyId,
    required this.propertyTitle,
    required this.subject,
    required this.status,
    required this.vendorName,
    this.vendorCompany,
    this.buyerName,
    this.lastResponsePreview,
    required this.createdAt,
  });

  factory EnquiryItem.fromJson(Map<String, dynamic> j) => EnquiryItem(
    id: j['id']?.toString() ?? '',
    enquiryCode: j['enquiry_code']?.toString() ?? '',
    propertyId: j['property_id']?.toString() ?? '',
    propertyTitle: j['property_title']?.toString() ?? '',
    subject: j['subject']?.toString() ?? '',
    status: j['status']?.toString() ?? 'OPEN',
    vendorName: j['vendor_name']?.toString() ?? '',
    vendorCompany: j['vendor_company']?.toString(),
    buyerName: j['buyer_name']?.toString(),
    lastResponsePreview: j['last_response_preview']?.toString(),
    createdAt: j['created_at']?.toString() ?? '',
  );
}

class EnquiryMessageItem {
  final String id;
  final String senderId;
  final String senderRole;
  final String senderName;
  final String message;
  final String createdAt;

  const EnquiryMessageItem({
    required this.id,
    required this.senderId,
    required this.senderRole,
    required this.senderName,
    required this.message,
    required this.createdAt,
  });

  factory EnquiryMessageItem.fromJson(Map<String, dynamic> j) =>
      EnquiryMessageItem(
        id: j['id']?.toString() ?? '',
        senderId: j['sender_id']?.toString() ?? '',
        senderRole: j['sender_role']?.toString() ?? 'customer',
        senderName: j['sender_name']?.toString() ?? '',
        message: j['message']?.toString() ?? '',
        createdAt: j['created_at']?.toString() ?? '',
      );
}

class AppointmentItem {
  final String id;
  final String appointmentCode;
  final String propertyId;
  final String propertyTitle;
  final String? city;
  final String? locality;
  final String scheduledDate;
  final String timeSlot;
  final String? visitMessage;
  final String status;
  final String? vendorResponseNote;
  final String? vendorCompany;
  final String? vendorName;
  final String? buyerName;
  final String? buyerEmail;
  final String? buyerPhone;

  const AppointmentItem({
    required this.id,
    required this.appointmentCode,
    required this.propertyId,
    required this.propertyTitle,
    this.city,
    this.locality,
    required this.scheduledDate,
    required this.timeSlot,
    this.visitMessage,
    required this.status,
    this.vendorResponseNote,
    this.vendorCompany,
    this.vendorName,
    this.buyerName,
    this.buyerEmail,
    this.buyerPhone,
  });

  factory AppointmentItem.fromJson(Map<String, dynamic> j) => AppointmentItem(
    id: j['id']?.toString() ?? '',
    appointmentCode: j['appointment_code']?.toString() ?? '',
    propertyId: j['property_id']?.toString() ?? '',
    propertyTitle: j['property_title']?.toString() ?? '',
    city: j['city']?.toString(),
    locality: j['locality']?.toString(),
    scheduledDate:
        j['scheduled_date_text']?.toString() ??
        j['scheduled_date']?.toString() ??
        '',
    timeSlot: j['time_slot']?.toString() ?? '',
    visitMessage: j['visit_message']?.toString(),
    status: j['status']?.toString() ?? 'REQUESTED',
    vendorResponseNote: j['vendor_response_note']?.toString(),
    vendorCompany: j['vendor_company']?.toString(),
    vendorName: j['vendor_name']?.toString(),
    buyerName: j['buyer_name']?.toString(),
    buyerEmail: j['buyer_email']?.toString(),
    buyerPhone: j['buyer_phone']?.toString(),
  );
}

class BookingItem {
  final String id;
  final String bookingCode;
  final String propertyId;
  final String propertyTitle;
  final double bookingAmount;
  final double? tokenAmount;
  final String status;
  final String paymentStatus;
  final String? buyerName;
  final String? vendorCompany;
  final String? receiptNumber;
  final bool disputeFlag;
  final String createdAt;

  const BookingItem({
    required this.id,
    required this.bookingCode,
    required this.propertyId,
    required this.propertyTitle,
    required this.bookingAmount,
    this.tokenAmount,
    required this.status,
    required this.paymentStatus,
    this.buyerName,
    this.vendorCompany,
    this.receiptNumber,
    this.disputeFlag = false,
    required this.createdAt,
  });

  static double _num(dynamic v) =>
      v is num ? v.toDouble() : double.tryParse(v?.toString() ?? '') ?? 0;

  factory BookingItem.fromJson(Map<String, dynamic> j) => BookingItem(
    id: j['id']?.toString() ?? '',
    bookingCode: j['booking_code']?.toString() ?? '',
    propertyId: j['property_id']?.toString() ?? '',
    propertyTitle: j['property_title']?.toString() ?? '',
    bookingAmount: _num(j['booking_amount']),
    tokenAmount: j['token_amount'] != null ? _num(j['token_amount']) : null,
    status: j['status']?.toString() ?? 'REQUESTED',
    paymentStatus: j['payment_status']?.toString() ?? 'NOT_APPLICABLE',
    buyerName: j['buyer_name']?.toString(),
    vendorCompany: j['vendor_company']?.toString(),
    receiptNumber: j['receipt_number']?.toString(),
    disputeFlag: j['dispute_flag'] == true,
    createdAt: j['created_at']?.toString() ?? '',
  );
}

class LeadItem {
  final String id;
  final String leadCode;
  final String customerName;
  final String? customerEmail;
  final String? customerPhone;
  final String propertyTitle;
  final String priority;
  final String status;
  final String? internalNotes;
  final String? enquirySubject;

  const LeadItem({
    required this.id,
    required this.leadCode,
    required this.customerName,
    this.customerEmail,
    this.customerPhone,
    required this.propertyTitle,
    required this.priority,
    required this.status,
    this.internalNotes,
    this.enquirySubject,
  });

  factory LeadItem.fromJson(Map<String, dynamic> j) => LeadItem(
    id: j['id']?.toString() ?? '',
    leadCode: j['lead_code']?.toString() ?? '',
    customerName: j['customer_name']?.toString() ?? '',
    customerEmail: j['customer_email']?.toString(),
    customerPhone: j['customer_phone']?.toString(),
    propertyTitle: j['property_title']?.toString() ?? '',
    priority: j['priority']?.toString() ?? 'MEDIUM',
    status: j['status']?.toString() ?? 'NEW',
    internalNotes: j['internal_notes']?.toString(),
    enquirySubject: j['enquiry_subject']?.toString(),
  );
}

class NotificationItem {
  final String id;
  final String title;
  final String message;
  final String type;
  final bool isRead;
  final String createdAt;

  const NotificationItem({
    required this.id,
    required this.title,
    required this.message,
    required this.type,
    required this.isRead,
    required this.createdAt,
  });

  factory NotificationItem.fromJson(Map<String, dynamic> j) => NotificationItem(
    id: j['id']?.toString() ?? '',
    title: j['title']?.toString() ?? '',
    message: j['message']?.toString() ?? '',
    type: j['type']?.toString() ?? 'system',
    isRead: j['is_read'] == true,
    createdAt: j['created_at']?.toString() ?? '',
  );
}

class DocumentItem {
  final String id;
  final String originalFilename;
  final String mimeType;
  final int sizeBytes;
  final String category;
  final String status;
  final String createdAt;

  const DocumentItem({
    required this.id,
    required this.originalFilename,
    required this.mimeType,
    required this.sizeBytes,
    required this.category,
    required this.status,
    required this.createdAt,
  });

  factory DocumentItem.fromJson(Map<String, dynamic> j) => DocumentItem(
    id: j['id']?.toString() ?? '',
    originalFilename: j['original_filename']?.toString() ?? 'document',
    mimeType: j['mime_type']?.toString() ?? '',
    sizeBytes: (j['size_bytes'] as num?)?.toInt() ?? 0,
    category: j['category']?.toString() ?? '',
    status: j['status']?.toString() ?? 'pending_review',
    createdAt: j['created_at']?.toString() ?? '',
  );
}
