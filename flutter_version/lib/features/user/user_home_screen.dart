import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/utils/formatters.dart';
import '../../shared/models/marketplace_models.dart';
import '../../shared/models/property_model.dart';
import '../../shared/services/auth_provider.dart';
import '../../shared/services/marketplace_service.dart';
import '../../shared/widgets/common_widgets.dart';
import '../../theme/app_theme.dart';
import '../properties/property_detail_screen.dart';

/// Buyer Dashboard home screen backed by `/api/user/dashboard`.
class UserHomeScreen extends StatefulWidget {
  final VoidCallback onExploreTap;
  final VoidCallback onActivityTap;

  const UserHomeScreen({
    super.key,
    required this.onExploreTap,
    required this.onActivityTap,
  });

  @override
  State<UserHomeScreen> createState() => _UserHomeScreenState();
}

class _UserHomeScreenState extends State<UserHomeScreen> {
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
      final res = await context.read<MarketplaceService>().fetchUserDashboard();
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

  List<PropertyItem> _parseProps(dynamic raw) {
    if (raw is! List) return const [];
    return raw
        .whereType<Map>()
        .map(
          (m) =>
              PropertyItem.fromJson(m.map((k, v) => MapEntry(k.toString(), v))),
        )
        .toList();
  }

  List<AppointmentItem> _parseVisits(dynamic raw) {
    if (raw is! List) return const [];
    return raw
        .whereType<Map>()
        .map(
          (m) => AppointmentItem.fromJson(
            m.map((k, v) => MapEntry(k.toString(), v)),
          ),
        )
        .toList();
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthProvider>().user;
    final counts = (_data['counts'] as Map?) ?? const {};
    final recommended = _parseProps(_data['recommendedProperties']);
    final featured = _parseProps(_data['featuredProperties']);
    final visits = _parseVisits(_data['upcomingAppointments']);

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
              border: Border.all(color: AppColors.gold.withValues(alpha: 0.35)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Welcome back, ${user?.fullName ?? 'Buyer'}',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 19,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  '${user?.city ?? 'Verified Buyer'} • Real-time property tracker',
                  style: const TextStyle(
                    color: AppColors.goldSoft,
                    fontSize: 12,
                  ),
                ),
                const SizedBox(height: 14),
                Wrap(
                  spacing: 10,
                  runSpacing: 8,
                  children: [
                    ElevatedButton.icon(
                      onPressed: widget.onExploreTap,
                      icon: const Icon(Icons.search_rounded, size: 18),
                      label: const Text('Explore Marketplace'),
                    ),
                    OutlinedButton(
                      style: OutlinedButton.styleFrom(
                        foregroundColor: Colors.white,
                        side: BorderSide(
                          color: AppColors.gold.withValues(alpha: 0.65),
                        ),
                      ),
                      onPressed: widget.onActivityTap,
                      child: const Text('View Activity'),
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
                  label: 'Saved Homes',
                  value: '${counts['wishlist'] ?? 0}',
                  icon: Icons.favorite_outline_rounded,
                  accent: Colors.pinkAccent,
                  onTap: widget.onActivityTap,
                ),
                KpiCard(
                  label: 'Enquiries',
                  value: '${counts['enquiries'] ?? 0}',
                  icon: Icons.chat_bubble_outline_rounded,
                  accent: AppColors.teal,
                  onTap: widget.onActivityTap,
                ),
                KpiCard(
                  label: 'Site Visits',
                  value: '${counts['appointments'] ?? 0}',
                  icon: Icons.event_note_outlined,
                  accent: AppColors.gold,
                  onTap: widget.onActivityTap,
                ),
                KpiCard(
                  label: 'Bookings',
                  value: '${counts['bookings'] ?? 0}',
                  icon: Icons.key_outlined,
                  accent: AppColors.orangePortal,
                  onTap: widget.onActivityTap,
                ),
              ],
            ),
            const SizedBox(height: 22),
            if (visits.isNotEmpty) ...[
              Text(
                'Upcoming Site Visits',
                style: Theme.of(
                  context,
                ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 8),
              ...visits.map(
                (v) => Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Card(
                    child: ListTile(
                      leading: const Icon(
                        Icons.calendar_month_rounded,
                        color: AppColors.gold,
                      ),
                      title: Text(
                        v.propertyTitle,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      subtitle: Text(
                        '${Formatters.shortDate(v.scheduledDate)} • ${v.timeSlot}',
                      ),
                      trailing: StatusBadge(status: v.status),
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 16),
            ],
            Text(
              recommended.isNotEmpty
                  ? 'Recommended For You'
                  : 'Featured Verified Properties',
              style: Theme.of(
                context,
              ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 10),
            ...(recommended.isNotEmpty ? recommended : featured).map(
              (p) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Card(
                  child: ListTile(
                    onTap: () => Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => PropertyDetailScreen(propertyId: p.id),
                      ),
                    ),
                    leading: AuthenticatedNetworkImage(
                      url: p.primaryImage,
                      width: 64,
                      height: 56,
                    ),
                    title: Text(
                      p.title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                    subtitle: Text('${p.locality}, ${p.city}'),
                    trailing: Text(
                      Formatters.currency(p.totalPrice),
                      style: const TextStyle(
                        color: AppColors.gold,
                        fontWeight: FontWeight.w800,
                      ),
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
