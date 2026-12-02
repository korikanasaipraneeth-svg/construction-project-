# SECURITY PERMISSION MATRIX
**Date:** 2026-12-01  

| Resource / Action | Anonymous | Customer (`customer`) | Unapproved Vendor | Approved Vendor (`vendor`) | Admin (`admin`) |
|---|---|---|---|---|---|
| `GET /api/properties` (Published/Reserved) | Allowed | Allowed | Allowed | Allowed | Allowed |
| `GET /api/properties/[id]` (Pending/Draft) | `404` | `404` | `404` | Owner: `200` / Other: `404` | `200` |
| `POST /api/documents` (Images/Docs) | `401` | Allowed (`documents:upload`) | Allowed (`documents:upload`) | Allowed | Allowed |
| `POST /api/documents` (`mediaKind=VIDEO`) | `401` | `403` | `403` | Allowed (MP4/WebM ≤ 50 MB) | `403` |
| `GET /api/property-media/[id]` (Pending/Draft) | `403` | `403` | `403` | Owner: `200`/`206` / Other: `403` | `200`/`206` |
| `POST/PATCH/DELETE /api/vendor/properties` | `401` | `403` | `403` | Own only (`403` on other) | `403` |
| `GET/PATCH /api/admin/*` | `401` | `403` | `403` | `403` | Allowed |
| `GET /api/vendor/mediators/*` & Connections | `401` | `403` | `403` | Allowed (contact gated by `contact_privacy`) | `403` |
| `GET /api/vendor/collaborations/[id]/documents/[docId]` | `401` | `403` | `403` | Participants only (`403` on non-participant) | `403` |
