import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/utils/formatters.dart';
import '../../shared/services/marketplace_service.dart';
import '../../shared/widgets/common_widgets.dart';
import '../../theme/app_theme.dart';

/// Admin Control Center overview backed by `/api/admin/dashboard`.
class AdminDashboardScreen extends StatefulWidget {
  final VoidCallback onOpenApprovals;
  final VoidCallback onOpenOperations;

  const AdminDashboardScreen({
    super.key,
    required this.onOpenApprovals,
    required this.onOpenOperations,
  });

  @override
  State<AdminDashboardScreen> createState() => _AdminDashboardScreenState();
}

class _AdminDashboardScreenState extends State<AdminDashboardScreen> {
  bool _loading = true;
  String? _error;
  Map<String, dynamic> _data = const {};

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await context
          .read<MarketplaceService>()
          .fetchAdminDashboard();
      if (!mounted) return;
      setState(() {
        _data = res;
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

  @override
  Widget build(BuildContext context) {
    final kpis = (_data['kpis'] as Map?) ?? const {};
    final pendingVendors = (_data['pendingVendors'] as List?) ?? const [];
    final pendingProps = (_data['pendingProperties'] as List?) ?? const [];
    final logs = (_data['recentActivities'] as List?) ?? const [];

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
        children: [
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(20),
              gradient: const LinearGradient(
                colors: [AppColors.navyDeep, AppColors.navyCard],
              ),
              border: Border.all(color: AppColors.gold.withValues(alpha: 0.4)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'ANURADHA GOVERNANCE PORTAL',
                  style: TextStyle(
                    color: AppColors.goldSoft,
                    fontSize: 10,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 1.0,
                  ),
                ),
                const SizedBox(height: 6),
                const Text(
                  'Enterprise RBAC, Approvals & Audit Oversight',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 14),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    ElevatedButton.icon(
                      onPressed: widget.onOpenApprovals,
                      icon: const Icon(Icons.verified_outlined, size: 18),
                      label: const Text('Review Approvals'),
                    ),
                    OutlinedButton.icon(
                      style: OutlinedButton.styleFrom(
                        foregroundColor: Colors.white,
                        side: BorderSide(
                          color: AppColors.gold.withValues(alpha: 0.6),
                        ),
                      ),
                      onPressed: widget.onOpenOperations,
                      icon: const Icon(
                        Icons.manage_accounts_outlined,
                        size: 18,
                      ),
                      label: const Text('Operations'),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          if (_loading)
            const SkeletonListPlaceholder(count: 3)
          else if (_error != null)
            ErrorRetryCard(message: _error!, onRetry: _load)
          else ...[
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: 12,
              crossAxisSpacing: 12,
              childAspectRatio: 1.55,
              children: [
                KpiCard(
                  label: 'Pending Vendors',
                  value: '${kpis['pendingVendorApprovals'] ?? 0}',
                  icon: Icons.storefront_outlined,
                  accent: AppColors.orangePortal,
                  onTap: widget.onOpenApprovals,
                ),
                KpiCard(
                  label: 'Pending Listings',
                  value: '${kpis['pendingPropertyApprovals'] ?? 0}',
                  icon: Icons.approval_outlined,
                  accent: AppColors.gold,
                  onTap: widget.onOpenApprovals,
                ),
                KpiCard(
                  label: 'Customers',
                  value: '${kpis['totalUsers'] ?? 0}',
                  icon: Icons.people_outline_rounded,
                  accent: AppColors.teal,
                  onTap: widget.onOpenOperations,
                ),
                KpiCard(
                  label: 'Total Bookings',
                  value: '${kpis['totalBookings'] ?? 0}',
                  icon: Icons.key_outlined,
                  accent: Colors.lightBlueAccent,
                  onTap: widget.onOpenOperations,
                ),
              ],
            ),
            if (pendingVendors.isNotEmpty) ...[
              const SizedBox(height: 20),
              Text(
                'Pending Vendor Reviews',
                style: Theme.of(
                  context,
                ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 8),
              ...pendingVendors.whereType<Map>().map(
                (v) => Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Card(
                    child: ListTile(
                      onTap: widget.onOpenApprovals,
                      title: Text(
                        v['company_name']?.toString() ?? '',
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                      subtitle: Text(
                        '${v['full_name'] ?? ''} • GSTIN: ${v['gstin'] ?? ''}',
                      ),
                      trailing: StatusBadge(
                        status: v['approval_status']?.toString() ?? 'PENDING',
                      ),
                    ),
                  ),
                ),
              ),
            ],
            if (pendingProps.isNotEmpty) ...[
              const SizedBox(height: 16),
              Text(
                'Pending Property Approvals',
                style: Theme.of(
                  context,
                ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 8),
              ...pendingProps.whereType<Map>().map(
                (p) => Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Card(
                    child: ListTile(
                      onTap: widget.onOpenApprovals,
                      title: Text(
                        p['title']?.toString() ?? '',
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                      subtitle: Text(
                        '${p['vendor_company'] ?? ''} • ${Formatters.currency(num.tryParse(p['total_price']?.toString() ?? '') ?? 0)}',
                      ),
                      trailing: StatusBadge(
                        status: p['status']?.toString() ?? 'PENDING_APPROVAL',
                      ),
                    ),
                  ),
                ),
              ),
            ],
            if (logs.isNotEmpty) ...[
              const SizedBox(height: 16),
              Text(
                'Recent Audit Stream',
                style: Theme.of(
                  context,
                ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 8),
              ...logs
                  .whereType<Map>()
                  .take(5)
                  .map(
                    (l) => Padding(
                      padding: const EdgeInsets.only(bottom: 6),
                      child: Card(
                        child: ListTile(
                          dense: true,
                          title: Text(
                            l['event_type']?.toString() ?? '',
                            style: const TextStyle(
                              fontWeight: FontWeight.w700,
                              fontSize: 13,
                            ),
                          ),
                          subtitle: Text(
                            '${l['actor_email'] ?? 'system'} • ${Formatters.dateTime(l['created_at']?.toString())}',
                            style: const TextStyle(fontSize: 11),
                          ),
                          trailing: StatusBadge(
                            status: l['status']?.toString() ?? 'info',
                          ),
                        ),
                      ),
                    ),
                  ),
            ],
          ],
        ],
      ),
    );
  }
}
