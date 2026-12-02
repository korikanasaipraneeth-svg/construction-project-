import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/utils/formatters.dart';
import '../../shared/services/auth_provider.dart';
import '../../shared/services/marketplace_service.dart';
import '../../shared/widgets/common_widgets.dart';
import '../../theme/app_theme.dart';

/// Approved Vendor Executive Dashboard backed by `/api/vendor/dashboard` &
/// `/api/vendor/analytics`.
class VendorDashboardScreen extends StatefulWidget {
  final VoidCallback onOpenProperties;
  final VoidCallback onOpenMediators;
  final VoidCallback onOpenWorkflow;

  const VendorDashboardScreen({
    super.key,
    required this.onOpenProperties,
    required this.onOpenMediators,
    required this.onOpenWorkflow,
  });

  @override
  State<VendorDashboardScreen> createState() => _VendorDashboardScreenState();
}

class _VendorDashboardScreenState extends State<VendorDashboardScreen> {
  bool _loading = true;
  String? _error;
  Map<String, dynamic> _dash = const {};
  Map<String, dynamic> _analytics = const {};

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
    final s = context.read<MarketplaceService>();
    try {
      final results = await Future.wait([
        s.fetchVendorDashboard(),
        s.fetchVendorAnalytics(),
      ]);
      if (!mounted) return;
      setState(() {
        _dash = results[0];
        _analytics = results[1];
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
    final user = context.watch<AuthProvider>().user;
    final kpis = (_dash['kpis'] as Map?) ?? const {};
    final recentProps = (_dash['recentProperties'] as List?) ?? const [];
    final monthly = (_analytics['monthlyTrend'] as List?) ?? const [];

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
                Row(
                  children: [
                    const StatusBadge(status: 'APPROVED'),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        user?.vendorCompanyName ?? user?.fullName ?? 'Partner',
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: Colors.white,
                          fontWeight: FontWeight.w800,
                          fontSize: 17,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                const Text(
                  'Manage property submissions, buyer site visits, B2B mediator collaborations, and conversion analytics.',
                  style: TextStyle(color: Color(0xFFCBD5E1), fontSize: 12),
                ),
                const SizedBox(height: 14),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    ElevatedButton.icon(
                      onPressed: widget.onOpenProperties,
                      icon: const Icon(Icons.add_business_rounded, size: 18),
                      label: const Text('My Properties'),
                    ),
                    OutlinedButton.icon(
                      style: OutlinedButton.styleFrom(
                        foregroundColor: Colors.white,
                        side: BorderSide(
                          color: AppColors.gold.withValues(alpha: 0.6),
                        ),
                      ),
                      onPressed: widget.onOpenMediators,
                      icon: const Icon(Icons.handshake_outlined, size: 18),
                      label: const Text('Mediator Network'),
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
                  label: 'Published',
                  value: '${kpis['publishedProperties'] ?? 0}',
                  icon: Icons.apartment_rounded,
                  accent: AppColors.teal,
                  onTap: widget.onOpenProperties,
                ),
                KpiCard(
                  label: 'Pending Admin',
                  value: '${kpis['pendingProperties'] ?? 0}',
                  icon: Icons.pending_actions_rounded,
                  accent: AppColors.gold,
                  onTap: widget.onOpenProperties,
                ),
                KpiCard(
                  label: 'Active Leads',
                  value: '${kpis['totalLeads'] ?? 0}',
                  icon: Icons.inbox_rounded,
                  accent: Colors.lightBlueAccent,
                  onTap: widget.onOpenWorkflow,
                ),
                KpiCard(
                  label: 'Site Visits',
                  value: '${kpis['upcomingVisits'] ?? 0}',
                  icon: Icons.event_available_rounded,
                  accent: AppColors.orangePortal,
                  onTap: widget.onOpenWorkflow,
                ),
              ],
            ),
            if (monthly.isNotEmpty) ...[
              const SizedBox(height: 20),
              Text(
                'Performance Trend',
                style: Theme.of(
                  context,
                ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 8),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    children: monthly.whereType<Map>().take(6).map((m) {
                      return Padding(
                        padding: const EdgeInsets.symmetric(vertical: 4),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              m['month']?.toString() ?? '',
                              style: const TextStyle(
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            Text(
                              'Leads: ${m['leads'] ?? 0} • Visits: ${m['appointments'] ?? 0} • Bookings: ${m['bookings'] ?? 0}',
                              style: const TextStyle(
                                fontSize: 12,
                                color: AppColors.textMuted,
                              ),
                            ),
                          ],
                        ),
                      );
                    }).toList(),
                  ),
                ),
              ),
            ],
            const SizedBox(height: 20),
            Text(
              'Recent Submissions',
              style: Theme.of(
                context,
              ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 8),
            if (recentProps.isEmpty)
              EmptyStateCard(
                icon: Icons.domain_add_rounded,
                title: 'No Listings Yet',
                message: 'Create your first property draft or submission.',
                action: ElevatedButton(
                  onPressed: widget.onOpenProperties,
                  child: const Text('Go to Properties'),
                ),
              )
            else
              ...recentProps.whereType<Map>().map(
                (p) => Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Card(
                    child: ListTile(
                      title: Text(
                        p['title']?.toString() ?? '',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                      subtitle: Text(
                        '${p['city'] ?? ''} • ${Formatters.currency(num.tryParse(p['total_price']?.toString() ?? '') ?? 0)}',
                      ),
                      trailing: StatusBadge(
                        status: p['status']?.toString() ?? 'DRAFT',
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ],
      ),
    );
  }
}
