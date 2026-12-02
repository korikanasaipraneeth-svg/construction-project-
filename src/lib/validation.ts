import { z } from "zod";
import { validatePasswordStrength } from "./security";
import { PROPERTY_CATEGORIES } from "./constants";

export { PROPERTY_CATEGORIES };

const strongPasswordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters long.")
  .max(128, "Password must not exceed 128 characters.")
  .superRefine((val, ctx) => {
    const check = validatePasswordStrength(val);
    if (!check.valid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: check.reason || "Password does not meet security policy.",
      });
    }
  });

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Please provide a valid email address.")
  .max(255);

const phoneSchema = z
  .string()
  .trim()
  .min(7, "Please provide a valid contact phone number.")
  .max(24)
  .regex(/^[+\d\s\-()]{7,24}$/, "Phone number contains invalid characters.");

export const registerCustomerSchema = z
  .object({
    accountType: z.literal("customer"),
    fullName: z.string().trim().min(2, "Full legal name is required.").max(150),
    email: emailSchema,
    phone: phoneSchema,
    govtId: z
      .string()
      .trim()
      .toUpperCase()
      .max(32)
      .optional()
      .or(z.literal("")),
    residenceType: z
      .enum([
        "Resident Indian (Domestic)",
        "Non-Resident Indian (NRI)",
        "Overseas Citizen (OCI/PIO)",
        "Institutional Investor",
      ])
      .default("Resident Indian (Domestic)"),
    propertyInterest: z
      .enum([
        "Luxury Villas & Estates",
        "Sky Apartments & Penthouses",
        "Mansion Plots & Land",
        "Gated Enclaves",
        "Commercial Hubs",
        "Residential Lands & Ventures",
      ])
      .default("Luxury Villas & Estates"),
    address: z.string().trim().max(400).optional().or(z.literal("")),
    city: z.string().trim().max(100).optional().or(z.literal("")),
    state: z.string().trim().max(100).optional().or(z.literal("")),
    pincode: z.string().trim().max(20).optional().or(z.literal("")),
    mfaEnabled: z.boolean().default(true),
    agreeTerms: z.literal(true, {
      message: "Consent to RERA disclosures and data terms is required.",
    }),
    password: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const registerVendorSchema = z
  .object({
    accountType: z.literal("vendor"),
    companyName: z.string().trim().min(2, "Registered company or seller name is required.").max(200),
    authorizedSignatory: z.string().trim().min(2, "Authorized signatory name is required.").max(150),
    phone: phoneSchema,
    email: emailSchema,
    gstin: z
      .string()
      .trim()
      .toUpperCase()
      .regex(
        /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/,
        "GSTIN must be a valid 15-character Indian GST tax identifier (e.g. 29ABCDE1234F1Z5)."
      ),
    cinMsme: z.string().trim().toUpperCase().max(40).optional().or(z.literal("")),
    reraRegistration: z.string().trim().toUpperCase().max(80).optional().or(z.literal("")),
    vendorType: z
      .enum([
        "Property Developer / Builder",
        "Individual Property Owner",
        "Land & Venture Promoter",
        "Commercial Property Owner",
        "Authorized Channel Partner",
      ])
      .default("Property Developer / Builder"),
    businessAddress: z.string().trim().max(400).optional().or(z.literal("")),
    city: z.string().trim().max(100).optional().or(z.literal("")),
    state: z.string().trim().max(100).optional().or(z.literal("")),
    pincode: z.string().trim().max(20).optional().or(z.literal("")),
    vendorCategory: z
      .enum([
        "Residential Properties & Villas",
        "Open Plots & Residential Ventures",
        "Apartments & Flats",
        "Commercial & Retail Spaces",
        "Agricultural & Farmlands",
        "Structural Steel & Cement",
        "Electrical & MEP Contracting",
        "Architectural Glass & Facades",
        "Civil Concrete & Foundation",
        "Interior Millwork & Finishes",
        "Heavy Machinery & Crane Plant",
      ])
      .default("Residential Properties & Villas"),
    annualTurnover: z
      .enum(["₹1 Cr - ₹5 Cr", "₹5 Cr - ₹25 Cr", "₹25 Cr - ₹100 Cr", "₹100 Cr+"])
      .default("₹5 Cr - ₹25 Cr"),
    mfaEnabled: z.boolean().default(true),
    agreeCode: z.literal(true, {
      message: "Compliance certification is required for vendor registration.",
    }),
    password: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required.").max(128),
});

export const otpSixDigitSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, "OTP must be exactly 6 numeric digits.");

export const forgotPasswordRequestSchema = z.object({
  email: emailSchema,
});

export const forgotPasswordVerifySchema = z.object({
  email: emailSchema,
  otp: otpSixDigitSchema,
});

export const resetPasswordSchema = z
  .object({
    resetToken: z.string().min(16, "Invalid or expired reset token.").max(1024),
    newPassword: strongPasswordSchema,
    confirmNewPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    path: ["confirmNewPassword"],
    message: "New passwords do not match.",
  });

export const verifyMfaSchema = z.object({
  challengeToken: z.string().min(16).max(1024),
  otp: otpSixDigitSchema,
});

export const verifyEmailSchema = z.object({
  email: emailSchema,
  otp: otpSixDigitSchema,
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required.").max(128),
    newPassword: strongPasswordSchema,
    confirmNewPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    path: ["confirmNewPassword"],
    message: "New passwords do not match.",
  });

export const consultationCreateSchema = z.object({
  name: z.string().trim().min(2, "Full name is required.").max(150),
  email: emailSchema,
  phone: phoneSchema.optional().or(z.literal("")),
  projectName: z.string().trim().min(2, "Project selection is required.").max(200),
  consultationType: z.enum([
    "Private Site Walkthrough",
    "Virtual Architectural Briefing",
  ]),
  message: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const consultationUpdateSchema = z.object({
  status: z.enum(["new", "scheduled", "in_review", "completed", "cancelled"]).optional(),
  assignedAdvisorId: z.string().uuid().nullable().optional(),
});

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(150).optional(),
  phone: phoneSchema.optional(),
  mfaEnabled: z.boolean().optional(),
  address: z.string().trim().max(400).optional().or(z.literal("")),
  city: z.string().trim().max(100).optional().or(z.literal("")),
  state: z.string().trim().max(100).optional().or(z.literal("")),
  pincode: z.string().trim().max(20).optional().or(z.literal("")),
  avatarUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (val) => {
        if (!val) return true;
        if (val.startsWith("/") && !val.startsWith("//")) return true;
        try {
          const u = new URL(val);
          return u.protocol === "https:" || u.protocol === "http:";
        } catch {
          return false;
        }
      },
      { message: "Avatar URL must be a valid http(s) or relative path." }
    )
    .optional()
    .or(z.literal("")),
  residenceType: z
    .enum([
      "Resident Indian (Domestic)",
      "Non-Resident Indian (NRI)",
      "Overseas Citizen (OCI/PIO)",
      "Institutional Investor",
    ])
    .optional(),
  propertyInterest: z
    .enum([
      "Luxury Villas & Estates",
      "Sky Apartments & Penthouses",
      "Mansion Plots & Land",
      "Gated Enclaves",
      "Commercial Hubs",
      "Residential Lands & Ventures",
    ])
    .optional(),
  companyName: z.string().trim().min(2).max(200).optional(),
  authorizedSignatory: z.string().trim().min(2).max(150).optional(),
  businessAddress: z.string().trim().max(400).optional().or(z.literal("")),
  reraRegistration: z.string().trim().max(80).optional().or(z.literal("")),
  vendorType: z.string().trim().max(80).optional(),
  logoUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (val) => {
        if (!val) return true;
        if (val.startsWith("/") && !val.startsWith("//")) return true;
        try {
          const u = new URL(val);
          return u.protocol === "https:" || u.protocol === "http:";
        } catch {
          return false;
        }
      },
      { message: "Logo URL must be a valid http(s) or relative path." }
    )
    .optional()
    .or(z.literal("")),
  vendorCategory: z
    .enum([
      "Residential Properties & Villas",
      "Open Plots & Residential Ventures",
      "Apartments & Flats",
      "Commercial & Retail Spaces",
      "Agricultural & Farmlands",
      "Structural Steel & Cement",
      "Electrical & MEP Contracting",
      "Architectural Glass & Facades",
      "Civil Concrete & Foundation",
      "Interior Millwork & Finishes",
      "Heavy Machinery & Crane Plant",
    ])
    .optional(),
  annualTurnover: z
    .enum(["₹1 Cr - ₹5 Cr", "₹5 Cr - ₹25 Cr", "₹25 Cr - ₹100 Cr", "₹100 Cr+"])
    .optional(),
});

export const adminUserUpdateSchema = z.object({
  roleName: z.enum(["customer", "vendor", "advisor", "admin"]).optional(),
  isActive: z.boolean().optional(),
  unlockAccount: z.boolean().optional(),
  kycStatus: z.enum(["pending", "verified", "rejected"]).optional(),
  complianceStatus: z.enum(["pending_review", "approved", "suspended"]).optional(),
});

// ── REAL ESTATE MARKETPLACE SCHEMAS ──

export const propertyMediaInputSchema = z.object({
  mediaType: z.enum(["IMAGE", "VIDEO", "FLOOR_PLAN", "BROCHURE"]),
  url: z.string().trim().max(1000).optional().nullable(),
  documentId: z.string().uuid().optional().nullable(),
  caption: z.string().trim().max(200).optional().nullable(),
  isPrimary: z.boolean().optional().default(false),
});

export const propertyDocumentInputSchema = z.object({
  documentId: z.string().uuid(),
  docType: z.enum(["OWNERSHIP", "LEGAL", "APPROVAL_CERTIFICATE", "SUPPORTING"]),
  title: z.string().trim().min(2).max(200),
});

export const propertyUpsertSchema = z.object({
  title: z.string().trim().min(4, "Property title must be at least 4 characters.").max(220),
  category: z.enum(PROPERTY_CATEGORIES),
  listingPurpose: z.enum(["SALE", "RENT", "LEASE", "JOINT_VENTURE"]).default("SALE"),
  propertyType: z.string().trim().min(2, "Property type is required.").max(80),
  country: z.string().trim().min(2).max(80).default("India"),
  state: z.string().trim().min(2, "State is required.").max(100),
  district: z.string().trim().max(100).optional().or(z.literal("")),
  city: z.string().trim().min(2, "City is required.").max(100),
  locality: z.string().trim().min(2, "Locality is required.").max(150),
  pincode: z.string().trim().max(20).optional().or(z.literal("")),
  fullAddress: z.string().trim().min(5, "Full property address is required.").max(600),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  totalArea: z.number().positive("Total area must be greater than zero."),
  areaUnit: z.enum(["Sq.Ft", "Sq.Yds", "Acres", "Hectares", "Sq.Meters"]).default("Sq.Ft"),
  plotDimensions: z.string().trim().max(100).optional().or(z.literal("")),
  facing: z.string().trim().max(40).optional().or(z.literal("")),
  bedrooms: z.number().int().min(0).max(50).nullable().optional(),
  bathrooms: z.number().int().min(0).max(50).nullable().optional(),
  floors: z.string().trim().max(60).optional().or(z.literal("")),
  constructionStatus: z.string().trim().max(80).optional().or(z.literal("")),
  specifications: z.record(z.string(), z.unknown()).optional().default({}),
  totalPrice: z.number().min(0, "Total price cannot be negative."),
  pricePerSqft: z.number().min(0).nullable().optional(),
  negotiable: z.boolean().default(false),
  maintenanceCharges: z.number().min(0).nullable().optional(),
  amenities: z.array(z.string().trim().max(80)).max(40).default([]),
  description: z.string().trim().min(20, "Property description must be at least 20 characters.").max(5000),
  highlights: z.array(z.string().trim().max(160)).max(20).default([]),
  nearbyFacilities: z.array(z.string().trim().max(160)).max(20).default([]),
  media: z
    .array(propertyMediaInputSchema)
    .max(30)
    .optional()
    .default([])
    .refine(
      (items) => items.filter((m) => m.mediaType === "VIDEO").length <= 1,
      { message: "Only one property video is allowed per property." }
    ),
  documents: z.array(propertyDocumentInputSchema).max(20).optional().default([]),
  submitForApproval: z.boolean().optional().default(false),
});

export const vendorApprovalActionSchema = z.object({
  action: z.enum(["APPROVE", "REJECT", "REQUEST_DOCUMENTS", "SUSPEND", "REACTIVATE"]),
  reason: z.string().trim().max(1000).optional().or(z.literal("")),
  requestedDocuments: z.array(z.string().trim().max(150)).max(15).optional().default([]),
});

export const propertyApprovalActionSchema = z.object({
  action: z.enum([
    "APPROVE_AND_PUBLISH",
    "REJECT",
    "REQUEST_DOCUMENTS",
    "UNPUBLISH",
    "SUSPEND",
    "FEATURE",
    "UNFEATURE",
    "MARK_RESERVED",
    "MARK_SOLD",
    "CLEAR_REPORT",
  ]),
  reason: z.string().trim().max(1000).optional().or(z.literal("")),
  requestedDocuments: z.array(z.string().trim().max(150)).max(15).optional().default([]),
});

export const enquiryCreateSchema = z.object({
  propertyId: z.string().uuid(),
  subject: z.string().trim().min(3, "Subject is required.").max(200),
  message: z.string().trim().min(5, "Message must be at least 5 characters.").max(3000),
});

export const enquiryMessageSchema = z.object({
  message: z.string().trim().min(1, "Message cannot be empty.").max(3000),
});

export const enquiryStatusUpdateSchema = z.object({
  status: z.enum(["OPEN", "RESPONDED", "CLOSED", "WITHDRAWN"]),
  reportReason: z.string().trim().max(500).optional(),
  isReported: z.boolean().optional(),
});

export const leadUpdateSchema = z.object({
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  status: z.enum(["NEW", "CONTACTED", "INTERESTED", "NEGOTIATION", "CONVERTED", "LOST"]).optional(),
  followUpDate: z.string().datetime().nullable().optional().or(z.literal("")),
  internalNotes: z.string().trim().max(3000).optional(),
});

export const appointmentCreateSchema = z.object({
  propertyId: z.string().uuid(),
  scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format."),
  timeSlot: z.string().trim().min(3).max(40),
  visitMessage: z.string().trim().max(1500).optional().or(z.literal("")),
});

export const appointmentActionSchema = z.object({
  action: z.enum([
    "CONFIRM",
    "REJECT",
    "RESCHEDULE",
    "COMPLETE",
    "CANCEL",
    "NO_SHOW",
    "COMPLAINT",
  ]),
  scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  timeSlot: z.string().trim().min(3).max(40).optional(),
  note: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const bookingCreateSchema = z.object({
  propertyId: z.string().uuid(),
  bookingAmount: z.number().positive("Booking amount must be positive.").optional(),
  tokenAmount: z.number().min(0).optional().nullable(),
  buyerNotes: z.string().trim().max(1500).optional().or(z.literal("")),
});

export const bookingUpdateSchema = z.object({
  status: z
    .enum([
      "REQUESTED",
      "CONFIRMED",
      "PAYMENT_PENDING",
      "PAYMENT_COMPLETED",
      "DOCUMENTATION",
      "COMPLETED",
      "CANCELLED",
      "REFUND_PROCESSING",
    ])
    .optional(),
  paymentStatus: z
    .enum(["NOT_APPLICABLE", "PENDING", "PARTIAL", "PAID", "REFUND_INITIATED", "REFUNDED"])
    .optional(),
  vendorNotes: z.string().trim().max(1500).optional(),
  cancellationReason: z.string().trim().max(1000).optional(),
  disputeFlag: z.boolean().optional(),
  disputeNotes: z.string().trim().max(1500).optional(),
  receiptNumber: z.string().trim().max(64).optional(),
});

export const queryCreateSchema = z.object({
  category: z.enum([
    "Property Complaint",
    "Vendor Complaint",
    "User Support",
    "Appointment Issue",
    "Booking Issue",
    "Payment Issue",
    "Technical Issue",
    "Account Verification Issue",
  ]),
  relatedPropertyId: z.string().uuid().optional().nullable(),
  relatedBookingId: z.string().uuid().optional().nullable(),
  subject: z.string().trim().min(4).max(200),
  description: z.string().trim().min(10).max(4000),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional().default("MEDIUM"),
  attachments: z.array(z.string().uuid()).max(10).optional().default([]),
});

export const queryUpdateSchema = z.object({
  status: z
    .enum(["OPEN", "ASSIGNED", "IN_PROGRESS", "AWAITING_RESPONSE", "ESCALATED", "RESOLVED", "CLOSED"])
    .optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
  assignedTo: z.string().uuid().nullable().optional(),
  internalNotes: z.string().trim().max(4000).optional(),
  resolutionDetails: z.string().trim().max(4000).optional(),
});

export const queryMessageSchema = z.object({
  message: z.string().trim().min(1).max(3000),
  isInternal: z.boolean().optional().default(false),
});

// ── MEDIATOR NETWORK & PROPERTY COLLABORATION SCHEMAS ──

export const mediatorProfileSettingsSchema = z.object({
  bio: z.string().trim().max(2000).optional().or(z.literal("")),
  experienceYears: z.number().int().min(0).max(80).optional(),
  specializations: z.array(z.enum(PROPERTY_CATEGORIES)).max(10).optional(),
  profileVisibility: z.enum(["PUBLIC_MEDIATORS", "MEDIATORS_ONLY", "HIDDEN"]).optional(),
  connectionVisibility: z.enum(["PUBLIC", "CONNECTIONS_ONLY", "PRIVATE"]).optional(),
  contactPrivacy: z.enum(["HIDDEN", "CONNECTIONS_ONLY", "COLLABORATION_ONLY"]).optional(),
  workingLocationIds: z.array(z.string().uuid()).max(20).optional(),
  primaryLocationId: z.string().uuid().nullable().optional(),
});

export const mediatorConnectionCreateSchema = z.object({
  recipientId: z.string().uuid("Valid mediator identifier is required."),
  message: z.string().trim().max(600).optional().or(z.literal("")),
});

export const mediatorConnectionActionSchema = z.object({
  action: z.enum(["ACCEPT", "REJECT", "CANCEL", "REMOVE"]),
});

export const propertyCollaborationCreateSchema = z.object({
  propertyId: z.string().uuid("Valid property identifier is required."),
  purpose: z.string().trim().min(2).max(120).default("Buyer Match"),
  buyerRequirement: z.string().trim().min(10, "Describe the buyer requirement (min 10 chars).").max(2000),
  buyerBudgetRange: z.string().trim().max(100).optional().or(z.literal("")),
  requiredPropertyType: z.string().trim().max(80).optional().or(z.literal("")),
  preferredLocation: z.string().trim().max(150).optional().or(z.literal("")),
  message: z.string().trim().max(1500).optional().or(z.literal("")),
});

export const propertyCollaborationActionSchema = z.object({
  action: z.enum(["ACCEPT", "REJECT", "CANCEL", "COMPLETE", "CLOSE"]),
  responseNote: z.string().trim().max(1000).optional().or(z.literal("")),
  shareOwnerContact: z.boolean().optional(),
});

export const collaborationActivitySchema = z.object({
  activityType: z.enum(["MESSAGE", "NOTE", "DOCUMENT_SHARE"]).default("MESSAGE"),
  content: z.string().trim().min(1, "Content is required.").max(3000),
  documentId: z.string().uuid().optional().nullable(),
});
