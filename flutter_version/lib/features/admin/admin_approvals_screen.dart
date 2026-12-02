import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/utils/formatters.dart';
import '../../shared/models/property_model.dart';
import '../../shared/services/marketplace_service.dart';
import '../../shared/widgets/common_widgets.dart';
import '../../theme/app_theme.dart';

/// Admin Approvals Queue for Vendors (KYC/GSTIN/RERA) & Properties (Publish/Reject/Feature).
class AdminApprovalsScreen extends StatefulWidget {
  const AdminApprovalsScreen({super.key});

  @override
  State<AdminApprovalsScreen> createState() => _AdminApprovalsScreenState();
}

class _AdminApprovalsScreenState extends State<AdminApprovalsScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs;
  String _vendorStatus = 'ALL';
  String _propTab = 'ALL';
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _vendors = const [];
  List<PropertyItem> _properties = const [];

  @override
  void initState() {
    super.initState();
    _tabs = TabController(length: 2, vsync: this);
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  @override
  void dispose() {
    _tabs.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final s = context.read<MarketplaceService>();
    try {
      final results = await Future.wait([
        s.fetchAdminVendors(status: _vendorStatus),
        s.fetchAdminProperties(tab: _propTab),
      ]);
      if (!mounted) return;
      setState(() {
        _vendors = results[0] as List<Map<String, dynamic>>;
        _properties = results[1] as List<PropertyItem>;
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

  Future<void> _actOnVendor(String id, String action) async {
    String? reason;
    if (action == 'REJECT' ||
        action == 'REQUEST_DOCUMENTS' ||
        action == 'SUSPEND') {
      reason = await _promptReason('Reason / Notes for $action');
      if (reason == null) return;
    }
    if (!mounted) return;
    try {
      await context.read<MarketplaceService>().actOnAdminVendor(
        id,
        action: action,
        reason: reason,
      );
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _actOnProperty(String id, String action) async {
    String? reason;
    if (action == 'REJECT' ||
        action == 'REQUEST_DOCUMENTS' ||
        action == 'SUSPEND') {
      reason = await _promptReason('Reason / Notes for $action');
      if (reason == null) return;
    }
    if (!mounted) return;
    try {
      await context.read<MarketplaceService>().actOnAdminProperty(
        id,
        action: action,
        reason: reason,
      );
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<String?> _promptReason(String title) async {
    final ctrl = TextEditingController();
    return showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(title),
        content: TextField(
          controller: ctrl,
          maxLines: 3,
          decoration: const InputDecoration(labelText: 'Admin Decision Note'),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, ctrl.text.trim()),
            child: const Text('Confirm'),
          ),
        ],
      ),
    );
  }

  Future<void> _inspectVendor(String vendorId) async {
    try {
      final detail = await context
          .read<MarketplaceService>()
          .fetchAdminVendorDetail(vendorId);
      if (!mounted) return;
      final v = (detail['vendor'] as Map?) ?? const {};
      final docs = (detail['documents'] as List?) ?? const [];
      showModalBottomSheet<void>(
        context: context,
        isScrollControlled: true,
        showDragHandle: true,
        builder: (ctx) => SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
            child: SingleChildScrollView(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    v['company_name']?.toString() ?? '',
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  Text(
                    'Signatory: ${v['authorized_signatory'] ?? v['full_name']} • ${v['email']}',
                  ),
                  const SizedBox(height: 8),
                  Text('GSTIN: ${v['gstin'] ?? '—'}'),
                  Text('RERA: ${v['rera_registration'] ?? '—'}'),
                  Text('Type: ${v['vendor_type'] ?? '—'}'),
                  const Divider(height: 20),
                  Text(
                    'Uploaded Documents (${docs.length})',
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(height: 6),
                  ...docs.whereType<Map>().map(
                    (d) => ListTile(
                      dense: true,
                      contentPadding: EdgeInsets.zero,
                      title: Text(d['original_filename']?.toString() ?? ''),
                      subtitle: Text(d['category']?.toString() ?? ''),
                      trailing: StatusBadge(
                        status: d['status']?.toString() ?? 'pending',
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        TabBar(
          controller: _tabs,
          tabs: [
            Tab(text: 'Vendors (${_vendors.length})'),
            Tab(text: 'Properties (${_properties.length})'),
          ],
        ),
        Expanded(
          child: _loading
              ? const Padding(
                  padding: EdgeInsets.all(16),
                  child: SkeletonListPlaceholder(count: 3),
                )
              : _error != null
              ? Padding(
                  padding: const EdgeInsets.all(16),
                  child: ErrorRetryCard(message: _error!, onRetry: _load),
                )
              : TabBarView(
                  controller: _tabs,
                  children: [_buildVendorsTab(), _buildPropertiesTab()],
                ),
        ),
      ],
    );
  }

  Widget _buildVendorsTab() {
    const filters = [
      'ALL',
      'PENDING',
      'DOCUMENTS_REQUIRED',
      'APPROVED',
      'REJECTED',
      'SUSPENDED',
    ];
    return Column(
      children: [
        SizedBox(
          height: 46,
          child: ListView.separated(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
            scrollDirection: Axis.horizontal,
            itemCount: filters.length,
            separatorBuilder: (_, _) => const SizedBox(width: 8),
            itemBuilder: (_, idx) {
              final f = filters[idx];
              return ChoiceChip(
                label: Text(f.replaceAll('_', ' ')),
                selected: _vendorStatus == f,
                onSelected: (_) {
                  setState(() => _vendorStatus = f);
                  _load();
                },
              );
            },
          ),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: _load,
            child: _vendors.isEmpty
                ? ListView(
                    padding: const EdgeInsets.all(16),
                    children: const [
                      EmptyStateCard(
                        icon: Icons.storefront_outlined,
                        title: 'No Vendors In Queue',
                        message: 'Select ALL to inspect all partner accounts.',
                      ),
                    ],
                  )
                : ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: _vendors.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 10),
                    itemBuilder: (_, idx) {
                      final v = _vendors[idx];
                      final id =
                          v['user_id']?.toString() ?? v['id']?.toString() ?? '';
                      final status =
                          v['approval_status']?.toString() ?? 'PENDING';
                      return Card(
                        child: Padding(
                          padding: const EdgeInsets.all(14),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  StatusBadge(status: status),
                                  const Spacer(),
                                  TextButton(
                                    onPressed: () => _inspectVendor(id),
                                    child: const Text('Inspect KYC'),
                                  ),
                                ],
                              ),
                              Text(
                                v['company_name']?.toString() ?? '',
                                style: const TextStyle(
                                  fontWeight: FontWeight.w800,
                                  fontSize: 16,
                                ),
                              ),
                              Text(
                                '${v['full_name'] ?? ''} • GSTIN: ${v['gstin'] ?? '—'}',
                                style: const TextStyle(
                                  fontSize: 12,
                                  color: AppColors.textMuted,
                                ),
                              ),
                              const SizedBox(height: 10),
                              Wrap(
                                spacing: 8,
                                runSpacing: 6,
                                children: [
                                  if (status != 'APPROVED')
                                    ElevatedButton(
                                      onPressed: () =>
                                          _actOnVendor(id, 'APPROVE'),
                                      child: const Text('Approve'),
                                    ),
                                  if (status == 'PENDING' ||
                                      status == 'DOCUMENTS_REQUIRED')
                                    OutlinedButton(
                                      onPressed: () =>
                                          _actOnVendor(id, 'REQUEST_DOCUMENTS'),
                                      child: const Text('Request Docs'),
                                    ),
                                  if (status != 'REJECTED')
                                    TextButton(
                                      onPressed: () =>
                                          _actOnVendor(id, 'REJECT'),
                                      child: const Text(
                                        'Reject',
                                        style: TextStyle(
                                          color: Colors.redAccent,
                                        ),
                                      ),
                                    ),
                                  if (status == 'APPROVED')
                                    OutlinedButton(
                                      onPressed: () =>
                                          _actOnVendor(id, 'SUSPEND'),
                                      child: const Text('Suspend'),
                                    ),
                                  if (status == 'SUSPENDED')
                                    ElevatedButton(
                                      onPressed: () =>
                                          _actOnVendor(id, 'REACTIVATE'),
                                      child: const Text('Reactivate'),
                                    ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
          ),
        ),
      ],
    );
  }

  Widget _buildPropertiesTab() {
    const tabs = ['ALL', 'PENDING', 'PUBLISHED', 'REJECTED', 'SUSPENDED'];
    return Column(
      children: [
        SizedBox(
          height: 46,
          child: ListView.separated(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
            scrollDirection: Axis.horizontal,
            itemCount: tabs.length,
            separatorBuilder: (_, _) => const SizedBox(width: 8),
            itemBuilder: (_, idx) {
              final t = tabs[idx];
              return ChoiceChip(
                label: Text(t),
                selected: _propTab == t,
                onSelected: (_) {
                  setState(() => _propTab = t);
                  _load();
                },
              );
            },
          ),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: _load,
            child: _properties.isEmpty
                ? ListView(
                    padding: const EdgeInsets.all(16),
                    children: const [
                      EmptyStateCard(
                        icon: Icons.apartment_outlined,
                        title: 'No Listings In Filter',
                        message:
                            'Properties submitted for moderation appear here.',
                      ),
                    ],
                  )
                : ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: _properties.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 10),
                    itemBuilder: (_, idx) {
                      final p = _properties[idx];
                      return Card(
                        child: Padding(
                          padding: const EdgeInsets.all(14),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  StatusBadge(status: p.status),
                                  const Spacer(),
                                  Text(
                                    p.propertyCode,
                                    style: const TextStyle(
                                      fontSize: 11,
                                      color: AppColors.textMuted,
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 8),
                              Text(
                                p.title,
                                style: const TextStyle(
                                  fontWeight: FontWeight.w800,
                                  fontSize: 15,
                                ),
                              ),
                              Text(
                                '${p.vendorCompany} • ${p.city} • ${Formatters.currency(p.totalPrice)}',
                                style: const TextStyle(
                                  color: AppColors.gold,
                                  fontWeight: FontWeight.w600,
                                  fontSize: 12,
                                ),
                              ),
                              const SizedBox(height: 10),
                              Wrap(
                                spacing: 8,
                                runSpacing: 6,
                                children: [
                                  if (p.status != 'PUBLISHED')
                                    ElevatedButton(
                                      onPressed: () => _actOnProperty(
                                        p.id,
                                        'APPROVE_AND_PUBLISH',
                                      ),
                                      child: const Text('Approve & Publish'),
                                    ),
                                  if (p.status == 'PUBLISHED')
                                    OutlinedButton(
                                      onPressed: () => _actOnProperty(
                                        p.id,
                                        p.isFeatured ? 'UNFEATURE' : 'FEATURE',
                                      ),
                                      child: Text(
                                        p.isFeatured ? 'Unfeature' : 'Feature',
                                      ),
                                    ),
                                  if (p.status == 'PUBLISHED')
                                    OutlinedButton(
                                      onPressed: () =>
                                          _actOnProperty(p.id, 'UNPUBLISH'),
                                      child: const Text('Unpublish'),
                                    ),
                                  if (p.status != 'REJECTED')
                                    TextButton(
                                      onPressed: () =>
                                          _actOnProperty(p.id, 'REJECT'),
                                      child: const Text(
                                        'Reject',
                                        style: TextStyle(
                                          color: Colors.redAccent,
                                        ),
                                      ),
                                    ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
          ),
        ),
      ],
    );
  }
}
