import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/utils/formatters.dart';
import '../../shared/models/marketplace_models.dart';
import '../../shared/services/auth_provider.dart';
import '../../shared/services/marketplace_service.dart';
import '../../shared/widgets/common_widgets.dart';
import '../../theme/app_theme.dart';
import '../documents/support_queries_screen.dart';
import '../notifications/notifications_screen.dart';

/// Strict Vendor Approval Gate screen.
/// Unapproved vendors (PENDING_APPROVAL, REJECTED, DOCUMENTS_REQUIRED, SUSPENDED)
/// are routed exclusively here and CANNOT access the approved vendor portal.
class VendorPendingScreen extends StatefulWidget {
  const VendorPendingScreen({super.key});

  @override
  State<VendorPendingScreen> createState() => _VendorPendingScreenState();
}

class _VendorPendingScreenState extends State<VendorPendingScreen> {
  bool _loading = true;
  bool _uploading = false;
  bool _resubmitting = false;
  String? _error;
  Map<String, dynamic> _statusData = const {};
  List<DocumentItem> _docs = const [];
  final _noteCtrl = TextEditingController();
  String _docCategory = 'vendor_kyc';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  @override
  void dispose() {
    _noteCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final service = context.read<MarketplaceService>();
    final auth = context.read<AuthProvider>();
    try {
      await auth.refreshMe(silent: true);
      final results = await Future.wait([
        service.fetchVendorPendingStatus(),
        service.fetchDocuments(),
      ]);
      if (!mounted) return;
      setState(() {
        _statusData = results[0] as Map<String, dynamic>;
        _docs = results[1] as List<DocumentItem>;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  Future<void> _pickAndUploadDocument() async {
    final service = context.read<MarketplaceService>();
    final result = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['pdf', 'jpg', 'jpeg', 'png', 'webp'],
    );
    if (result == null || result.files.isEmpty) return;
    final file = result.files.first;
    if (file.path == null || file.path!.isEmpty) return;

    setState(() => _uploading = true);
    try {
      await service.uploadDocument(
        filePath: file.path!,
        fileName: file.name,
        category: _docCategory,
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Uploaded ${file.name} securely.')),
      );
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(e.toString())));
    } finally {
      if (mounted) setState(() => _uploading = false);
    }
  }

  Future<void> _resubmit() async {
    setState(() => _resubmitting = true);
    try {
      await context.read<MarketplaceService>().resubmitVendorApplication(
        _noteCtrl.text,
      );
      _noteCtrl.clear();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Resubmission sent to Admin review queue.'),
        ),
      );
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(e.toString())));
    } finally {
      if (mounted) setState(() => _resubmitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final user = auth.user;
    final vendor = (_statusData['vendor'] as Map?) ?? const {};
    final historyRaw = (_statusData['approvalHistory'] as List?) ?? const [];
    final status =
        vendor['approval_status']?.toString() ??
        user?.vendorApprovalStatus ??
        'PENDING_APPROVAL';
    final reason =
        vendor['rejection_reason']?.toString() ?? user?.vendorRejectionReason;
    final reqDocs = vendor['requested_documents']?.toString();

    return Scaffold(
      appBar: AppBar(
        title: const Text('Vendor Verification Gate'),
        actions: [
          IconButton(
            tooltip: 'Notifications',
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => const NotificationsScreen(),
              ),
            ),
            icon: const Icon(Icons.notifications_outlined),
          ),
          IconButton(
            tooltip: 'Support',
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => const SupportQueriesScreen(),
              ),
            ),
            icon: const Icon(Icons.support_agent_outlined),
          ),
        ],
      ),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: _load,
          child: _loading
              ? const Padding(
                  padding: EdgeInsets.all(16),
                  child: SkeletonListPlaceholder(count: 3),
                )
              : _error != null
              ? ListView(
                  padding: const EdgeInsets.all(16),
                  children: [ErrorRetryCard(message: _error!, onRetry: _load)],
                )
              : ListView(
                  padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
                  children: [
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Wrap(
                              alignment: WrapAlignment.spaceBetween,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              spacing: 8,
                              runSpacing: 6,
                              children: [
                                StatusBadge(status: status),
                                TextButton.icon(
                                  onPressed: _load,
                                  icon: const Icon(
                                    Icons.refresh_rounded,
                                    size: 16,
                                  ),
                                  label: const Text('Refresh Status'),
                                ),
                              ],
                            ),
                            const SizedBox(height: 10),
                            Text(
                              vendor['company_name']?.toString() ??
                                  user?.vendorCompanyName ??
                                  'Vendor Partner Account',
                              style: Theme.of(context).textTheme.titleLarge
                                  ?.copyWith(fontWeight: FontWeight.w800),
                            ),
                            const SizedBox(height: 6),
                            const Text(
                              'Your vendor workspace unlocks automatically once Admin approves your GSTIN, RERA, and KYC verification.',
                              style: TextStyle(
                                fontSize: 13,
                                color: AppColors.textMuted,
                              ),
                            ),
                            if ((reason ?? '').isNotEmpty) ...[
                              const SizedBox(height: 12),
                              Container(
                                width: double.infinity,
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(
                                  color: Colors.red.withValues(alpha: 0.1),
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                child: Text(
                                  'Review Feedback: $reason',
                                  style: const TextStyle(
                                    color: Colors.redAccent,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ),
                            ],
                            if ((reqDocs ?? '').isNotEmpty) ...[
                              const SizedBox(height: 10),
                              Container(
                                width: double.infinity,
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(
                                  color: AppColors.gold.withValues(alpha: 0.12),
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                child: Text(
                                  'Requested Documents: $reqDocs',
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Text(
                              'Compliance Document Vault (${_docs.length})',
                              style: Theme.of(context).textTheme.titleMedium
                                  ?.copyWith(fontWeight: FontWeight.w800),
                            ),
                            const SizedBox(height: 10),
                            DropdownButtonFormField<String>(
                              initialValue: _docCategory,
                              isExpanded: true,
                              decoration: const InputDecoration(
                                labelText: 'Document Type',
                              ),
                              items: const [
                                DropdownMenuItem(
                                  value: 'vendor_kyc',
                                  child: Text(
                                    'Company KYC / GSTIN',
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                                DropdownMenuItem(
                                  value: 'rera_certificate',
                                  child: Text(
                                    'RERA Registration',
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                                DropdownMenuItem(
                                  value: 'identity_proof',
                                  child: Text(
                                    'Authorized Signatory ID',
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                              ],
                              onChanged: (v) {
                                if (v != null) {
                                  setState(() => _docCategory = v);
                                }
                              },
                            ),
                            const SizedBox(height: 12),
                            ElevatedButton.icon(
                              onPressed: _uploading
                                  ? null
                                  : _pickAndUploadDocument,
                              icon: const Icon(Icons.upload_file_rounded),
                              label: Text(
                                _uploading
                                    ? 'Uploading...'
                                    : 'Upload PDF / Image Document',
                              ),
                            ),
                            if (_docs.isNotEmpty) ...[
                              const SizedBox(height: 12),
                              ..._docs.map(
                                (d) => ListTile(
                                  contentPadding: EdgeInsets.zero,
                                  leading: const Icon(
                                    Icons.description_outlined,
                                    color: AppColors.gold,
                                  ),
                                  title: Text(
                                    d.originalFilename,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                  subtitle: Text(
                                    '${d.category} • ${(d.sizeBytes / 1024).toStringAsFixed(0)} KB',
                                  ),
                                  trailing: StatusBadge(status: d.status),
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                    if (status == 'REJECTED' ||
                        status == 'DOCUMENTS_REQUIRED') ...[
                      const SizedBox(height: 16),
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(16),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              const Text(
                                'Resubmit Application for Review',
                                style: TextStyle(
                                  fontWeight: FontWeight.w800,
                                  fontSize: 15,
                                ),
                              ),
                              const SizedBox(height: 10),
                              TextField(
                                controller: _noteCtrl,
                                maxLines: 3,
                                decoration: const InputDecoration(
                                  labelText:
                                      'Clarification / Updated Document Note',
                                ),
                              ),
                              const SizedBox(height: 12),
                              ElevatedButton(
                                onPressed: _resubmitting ? null : _resubmit,
                                child: Text(
                                  _resubmitting
                                      ? 'Submitting...'
                                      : 'Resubmit for Admin Approval',
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                    if (historyRaw.isNotEmpty) ...[
                      const SizedBox(height: 16),
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(16),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'Verification Audit Trail',
                                style: TextStyle(
                                  fontWeight: FontWeight.w800,
                                  fontSize: 15,
                                ),
                              ),
                              const SizedBox(height: 8),
                              ...historyRaw.whereType<Map>().map(
                                (h) => Padding(
                                  padding: const EdgeInsets.only(bottom: 8),
                                  child: Row(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      StatusBadge(
                                        status:
                                            h['action']?.toString() ?? 'LOG',
                                      ),
                                      const SizedBox(width: 10),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              h['note']?.toString() ?? '',
                                              style: const TextStyle(
                                                fontSize: 13,
                                              ),
                                            ),
                                            Text(
                                              Formatters.dateTime(
                                                h['created_at']?.toString(),
                                              ),
                                              style: const TextStyle(
                                                fontSize: 11,
                                                color: AppColors.textMuted,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                    const SizedBox(height: 20),
                    OutlinedButton.icon(
                      style: OutlinedButton.styleFrom(
                        foregroundColor: Colors.redAccent,
                        side: const BorderSide(color: Colors.redAccent),
                      ),
                      onPressed: () => auth.logout(),
                      icon: const Icon(Icons.logout_rounded),
                      label: const Text('Sign Out'),
                    ),
                  ],
                ),
        ),
      ),
    );
  }
}
