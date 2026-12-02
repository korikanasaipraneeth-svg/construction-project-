import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/utils/formatters.dart';
import '../../shared/services/marketplace_service.dart';
import '../../shared/widgets/common_widgets.dart';
import '../../theme/app_theme.dart';
import '../profile/profile_screen.dart';

/// Admin System Screen: Platform Analytics, Security Audit Logs, RBAC Matrix,
/// Platform Settings, and Profile controls.
class AdminSystemScreen extends StatefulWidget {
  const AdminSystemScreen({super.key});

  @override
  State<AdminSystemScreen> createState() => _AdminSystemScreenState();
}

class _AdminSystemScreenState extends State<AdminSystemScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs;
  bool _loading = true;
  String? _error;
  Map<String, dynamic> _analytics = const {};
  Map<String, dynamic> _settings = const {};
  List<Map<String, dynamic>> _logs = const [];

  @override
  void initState() {
    super.initState();
    _tabs = TabController(length: 4, vsync: this);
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
        s.fetchAdminAnalytics(),
        s.fetchAdminSettings(),
        s.fetchAdminAuditLogs(limit: 50),
      ]);
      if (!mounted) return;
      setState(() {
        _analytics = results[0] as Map<String, dynamic>;
        _settings = results[1] as Map<String, dynamic>;
        _logs = results[2] as List<Map<String, dynamic>>;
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
    return Column(
      children: [
        TabBar(
          controller: _tabs,
          isScrollable: true,
          tabAlignment: TabAlignment.start,
          tabs: const [
            Tab(text: 'Analytics'),
            Tab(text: 'Audit Logs'),
            Tab(text: 'RBAC & Settings'),
            Tab(text: 'Profile'),
          ],
        ),
        Expanded(
          child: TabBarView(
            controller: _tabs,
            children: [
              _buildAnalytics(),
              _buildAuditLogs(),
              _buildRbacAndSettings(),
              const ProfileScreen(),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildAnalytics() {
    if (_loading) {
      return const Padding(
        padding: EdgeInsets.all(16),
        child: SkeletonListPlaceholder(count: 3),
      );
    }
    if (_error != null) {
      return Padding(
        padding: const EdgeInsets.all(16),
        child: ErrorRetryCard(message: _error!, onRetry: _load),
      );
    }
    final summary = (_analytics['summary'] as Map?) ?? const {};
    final cats = (_analytics['categoryDistribution'] as List?) ?? const [];
    final locs = (_analytics['locationDistribution'] as List?) ?? const [];

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
            childAspectRatio: 1.65,
            children: [
              KpiCard(
                label: 'Approved Vendors',
                value: '${summary['approvedVendors'] ?? 0}',
                icon: Icons.verified_user_outlined,
                accent: AppColors.teal,
              ),
              KpiCard(
                label: 'Active Listings',
                value: '${summary['activeListings'] ?? 0}',
                icon: Icons.apartment_rounded,
                accent: AppColors.gold,
              ),
            ],
          ),
          const SizedBox(height: 16),
          const Text(
            'Category Distribution',
            style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
          ),
          const SizedBox(height: 8),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                children: cats
                    .whereType<Map>()
                    .map(
                      (c) => Padding(
                        padding: const EdgeInsets.symmetric(vertical: 4),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(c['category']?.toString() ?? ''),
                            Text(
                              '${c['count'] ?? 0}',
                              style: const TextStyle(
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ],
                        ),
                      ),
                    )
                    .toList(),
              ),
            ),
          ),
          const SizedBox(height: 16),
          const Text(
            'Top Markets',
            style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
          ),
          const SizedBox(height: 8),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                children: locs
                    .whereType<Map>()
                    .map(
                      (l) => Padding(
                        padding: const EdgeInsets.symmetric(vertical: 4),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(l['city']?.toString() ?? ''),
                            Text(
                              '${l['count'] ?? 0} listings',
                              style: const TextStyle(color: AppColors.gold),
                            ),
                          ],
                        ),
                      ),
                    )
                    .toList(),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildAuditLogs() {
    if (_loading) {
      return const Padding(
        padding: EdgeInsets.all(16),
        child: SkeletonListPlaceholder(count: 3),
      );
    }
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _logs.length,
        separatorBuilder: (_, _) => const SizedBox(height: 8),
        itemBuilder: (_, idx) {
          final l = _logs[idx];
          return Card(
            child: ListTile(
              title: Text(
                l['event_type']?.toString() ?? '',
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
              subtitle: Text(
                '${l['actor_email'] ?? 'system'} • ${Formatters.dateTime(l['created_at']?.toString())}',
              ),
              trailing: StatusBadge(
                status: l['severity']?.toString() ?? 'info',
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildRbacAndSettings() {
    final roles = (_settings['roles'] as List?) ?? const [];
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const Text(
            'Server Role-Based Access Control (RBAC) Matrix',
            style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
          ),
          const SizedBox(height: 10),
          ...roles.whereType<Map>().map(
            (r) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        r['role']?.toString().toUpperCase() ?? '',
                        style: const TextStyle(
                          fontWeight: FontWeight.w800,
                          color: AppColors.gold,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        r['description']?.toString() ?? '',
                        style: const TextStyle(
                          fontSize: 12,
                          color: AppColors.textMuted,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        children: ((r['permissions'] as List?) ?? const [])
                            .map(
                              (p) => Chip(
                                label: Text(
                                  p.toString(),
                                  style: const TextStyle(fontSize: 10),
                                ),
                                visualDensity: VisualDensity.compact,
                              ),
                            )
                            .toList(),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
