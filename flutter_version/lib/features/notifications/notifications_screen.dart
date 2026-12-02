import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/utils/formatters.dart';
import '../../shared/models/marketplace_models.dart';
import '../../shared/services/auth_provider.dart';
import '../../shared/services/marketplace_service.dart';
import '../../shared/widgets/common_widgets.dart';
import '../../theme/app_theme.dart';

/// Real-time notifications inbox connected to `/api/notifications`.
class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  bool _loading = true;
  String? _error;
  List<NotificationItem> _items = const [];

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
      final list = await context
          .read<MarketplaceService>()
          .fetchNotifications();
      if (!mounted) return;
      setState(() {
        _items = list;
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

  Future<void> _markAll() async {
    final service = context.read<MarketplaceService>();
    final auth = context.read<AuthProvider>();
    await service.markNotificationsRead(markAll: true);
    await auth.refreshMe(silent: true);
    await _load();
  }

  Future<void> _markOne(NotificationItem item) async {
    if (item.isRead) return;
    final service = context.read<MarketplaceService>();
    final auth = context.read<AuthProvider>();
    await service.markNotificationsRead(id: item.id);
    await auth.refreshMe(silent: true);
    await _load();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Notifications'),
        actions: [
          if (_items.any((e) => !e.isRead))
            TextButton(onPressed: _markAll, child: const Text('Mark All Read')),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: _loading
            ? const Padding(
                padding: EdgeInsets.all(16),
                child: SkeletonListPlaceholder(count: 4),
              )
            : _error != null
            ? ListView(
                padding: const EdgeInsets.all(16),
                children: [ErrorRetryCard(message: _error!, onRetry: _load)],
              )
            : _items.isEmpty
            ? ListView(
                padding: const EdgeInsets.all(16),
                children: const [
                  EmptyStateCard(
                    icon: Icons.notifications_none_rounded,
                    title: 'All Caught Up',
                    message:
                        'Approval updates, visit alerts, and mediator requests appear here.',
                  ),
                ],
              )
            : ListView.separated(
                padding: const EdgeInsets.all(16),
                itemCount: _items.length,
                separatorBuilder: (_, _) => const SizedBox(height: 10),
                itemBuilder: (_, idx) {
                  final n = _items[idx];
                  return Card(
                    child: ListTile(
                      onTap: () => _markOne(n),
                      leading: CircleAvatar(
                        backgroundColor: n.isRead
                            ? Colors.blueGrey.withValues(alpha: 0.14)
                            : AppColors.gold.withValues(alpha: 0.18),
                        child: Icon(
                          n.isRead
                              ? Icons.drafts_outlined
                              : Icons.notifications_active_rounded,
                          color: n.isRead
                              ? AppColors.textMuted
                              : AppColors.gold,
                          size: 20,
                        ),
                      ),
                      title: Text(
                        n.title,
                        style: TextStyle(
                          fontWeight: n.isRead
                              ? FontWeight.w600
                              : FontWeight.w800,
                        ),
                      ),
                      subtitle: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const SizedBox(height: 4),
                          Text(n.message),
                          const SizedBox(height: 4),
                          Text(
                            Formatters.dateTime(n.createdAt),
                            style: const TextStyle(
                              fontSize: 11,
                              color: AppColors.textMuted,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
      ),
    );
  }
}
